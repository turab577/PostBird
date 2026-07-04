import { createFileRoute } from "@tanstack/react-router";

// Paddle Billing webhook. Maps an event back to a user via the `custom_data`
// (user_id) we set at checkout, then upgrades / downgrades the subscription.
// Signed with HMAC-SHA256 in the `Paddle-Signature` header.
export const Route = createFileRoute("/api/public/hooks/paddle")({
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

// Pull the first price id out of a subscription/transaction `items` array.
function firstPriceId(items: unknown): string | null {
  if (!Array.isArray(items)) return null;
  for (const it of items) {
    const price = (it as Record<string, unknown>)?.price as Record<string, unknown> | undefined;
    const id = asString(price?.id);
    if (id) return id;
  }
  return null;
}

function periodEnd(data: Record<string, unknown>, plan: PlanKey): string {
  const billing = (data.current_billing_period ?? data.billing_period ?? {}) as Record<
    string,
    unknown
  >;
  const ends = asString(billing.ends_at) || asString(data.next_billed_at);
  if (ends) return new Date(ends).toISOString();
  const d = new Date();
  if (plan === "pro_yearly") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

async function handle(request: Request): Promise<Response> {
  const rawBody = await request.text();

  const { verifyWebhookSignature, planForPrice } = await import("@/lib/paddle.server");
  const signature = request.headers.get("paddle-signature");
  if (!verifyWebhookSignature(rawBody, signature)) {
    return Response.json({ ok: false, error: "invalid signature" }, { status: 401 });
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return Response.json({ ok: false, error: "bad json" }, { status: 400 });
  }

  const eventType = String(payload.event_type ?? "");
  const data = (payload.data ?? {}) as Record<string, unknown>;
  const custom = (data.custom_data ?? {}) as Record<string, unknown>;

  // A Paddle subscription id: `sub_...` on subscription.* events, or the linked
  // `subscription_id` on transaction.* events. We store it as provider_tracker
  // so later events without custom_data can still map back to the user.
  const subscriptionId =
    eventType.startsWith("subscription.") ? asString(data.id) : asString(data.subscription_id);

  const priceId = firstPriceId(data.items);
  let plan = planForPrice(priceId) as PlanKey | null;

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  // Resolve the user: prefer custom_data.user_id from checkout; otherwise fall
  // back to the row we previously stored for this subscription id.
  let userId = asString(custom.user_id);
  if (!userId && subscriptionId) {
    const { data: existing } = await supabaseAdmin
      .from("subscriptions")
      .select("user_id,plan")
      .eq("provider_tracker", subscriptionId)
      .maybeSingle();
    userId = existing?.user_id ?? null;
    if (!plan && existing?.plan && existing.plan !== "free") plan = existing.plan as PlanKey;
  }

  if (!userId) {
    return Response.json({ ok: true, note: "could not map event to a user", event: eventType });
  }

  const now = new Date().toISOString();

  // Paddle subscription status: active | trialing | past_due | paused | canceled.
  const status = String(data.status ?? "");
  const isRevoke =
    /subscription\.canceled/.test(eventType) || /canceled|paused/.test(status);
  const isGrant =
    /transaction\.completed/.test(eventType) ||
    (/subscription\.(created|activated|updated|resumed|imported)/.test(eventType) &&
      /active|trialing|past_due/.test(status));

  if (isRevoke) {
    const { error } = await supabaseAdmin.from("subscriptions").upsert(
      {
        user_id: userId,
        plan: "free",
        status: "canceled",
        provider: "paddle",
        provider_tracker: subscriptionId,
        updated_at: now,
      },
      { onConflict: "user_id" },
    );
    if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });
    return Response.json({ ok: true, status: "downgraded" });
  }

  if (!isGrant) {
    return Response.json({ ok: true, note: "ignored event", event: eventType, status });
  }

  if (plan !== "pro_monthly" && plan !== "pro_yearly") {
    return Response.json({ ok: true, note: "could not map event to a plan", event: eventType });
  }

  const { error } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan,
      status: "active",
      provider: "paddle",
      provider_tracker: subscriptionId,
      current_period_end: periodEnd(data, plan),
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (error) return Response.json({ ok: false, error: error.message }, { status: 500 });

  return Response.json({ ok: true, status: "active", plan });
}
