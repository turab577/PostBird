import { createFileRoute } from "@tanstack/react-router";

// Lemon Squeezy subscription webhook. Maps an event back to a user via the
// `custom_data` we set at checkout (user_id + plan), then upgrades / downgrades
// the subscription. Signed with HMAC-SHA256 in the `X-Signature` header.
export const Route = createFileRoute("/api/public/hooks/lemonsqueezy")({
  server: {
    handlers: {
      POST: ({ request }: { request: Request }) => handle(request),
    },
  },
});

type PlanKey = "free" | "pro_monthly" | "pro_yearly";

function asString(v: unknown): string | null {
  return typeof v === "string" && v ? v : typeof v === "number" ? String(v) : null;
}

function periodEnd(attrs: Record<string, unknown>, plan: PlanKey): string {
  // Prefer Lemon Squeezy's own dates; fall back to a computed term.
  const renews = asString(attrs.renews_at);
  const ends = asString(attrs.ends_at);
  if (renews) return new Date(renews).toISOString();
  if (ends) return new Date(ends).toISOString();
  const d = new Date();
  if (plan === "pro_yearly") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

async function handle(request: Request): Promise<Response> {
  const rawBody = await request.text();

  const { verifyWebhookSignature, planForVariant } = await import("@/lib/lemonsqueezy.server");
  const signature = request.headers.get("x-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return Response.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }

  const meta = (payload.meta ?? {}) as Record<string, unknown>;
  const eventName = String(meta.event_name ?? "");
  const custom = (meta.custom_data ?? {}) as Record<string, unknown>;
  const data = (payload.data ?? {}) as Record<string, unknown>;
  const attrs = (data.attributes ?? {}) as Record<string, unknown>;

  const userId = asString(custom.user_id);
  let plan = asString(custom.plan) as PlanKey | null;
  // Fall back to the variant → plan map if custom data is missing.
  if (plan !== "pro_monthly" && plan !== "pro_yearly") {
    plan = planForVariant(asString(attrs.variant_id));
  }

  if (!userId || (plan !== "pro_monthly" && plan !== "pro_yearly")) {
    return Response.json({ ok: true, note: "could not map event to a user/plan" });
  }

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();

  // Lemon Squeezy subscription status: on_trial | active | paused | past_due |
  // unpaid | cancelled | expired. Anything not active means revoke Pro.
  const status = String(attrs.status ?? "");
  const isActive =
    /subscription_created|subscription_updated|subscription_resumed|subscription_payment_success|subscription_plan_changed/.test(
      eventName,
    ) && /active|on_trial|past_due/.test(status);
  const isRevoke =
    /subscription_cancelled|subscription_expired|subscription_paused/.test(eventName) ||
    /cancelled|expired|unpaid/.test(status);

  const subscriptionId = asString(data.id);

  if (isRevoke && !isActive) {
    const { error } = await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: userId,
        plan: "free",
        status: "canceled",
        provider: "lemonsqueezy",
        provider_tracker: subscriptionId,
        updated_at: now,
      },
      { onConflict: "user_id" },
    );
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    return Response.json({ ok: true, status: "downgraded" });
  }

  if (!isActive) {
    return Response.json({ ok: true, note: "ignored event", event: eventName, status });
  }

  // Upsert (not update): the subscriptions row may be missing for users who
  // predate the handle_new_user trigger; an UPDATE would silently no-op.
  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan,
      status: "active",
      provider: "lemonsqueezy",
      provider_tracker: subscriptionId,
      current_period_end: periodEnd(attrs, plan),
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  return Response.json({ ok: true, status: "active", plan });
}
