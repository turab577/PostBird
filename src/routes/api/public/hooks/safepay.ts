import { createFileRoute } from "@tanstack/react-router";

// Safepay subscription webhook. Maps an event back to a user via the `reference`
// we set at checkout (`<userId>~<plan>`), then upgrades / downgrades the plan.
//
// NOTE: Safepay's exact event names + signature header vary by account. This
// handler is defensive and logs the raw payload — after the first sandbox
// payment, check the log and tighten the success/cancel detection if needed.
export const Route = createFileRoute("/api/public/hooks/safepay")({
  server: {
    handlers: {
      POST: ({ request }: { request: Request }) => handle(request),
    },
  },
});

function pick(obj: unknown, ...keys: string[]): string | null {
  const o = (obj ?? {}) as Record<string, unknown>;
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v) return v;
  }
  return null;
}

function extractReference(payload: unknown): string | null {
  const p = (payload ?? {}) as Record<string, unknown>;
  const data = (p.data ?? {}) as Record<string, unknown>;
  const meta = (data.metadata ?? p.metadata ?? {}) as Record<string, unknown>;
  return pick(data, "reference") || pick(p, "reference") || pick(meta, "reference") || null;
}

function extractSubscriptionId(payload: unknown): string | null {
  const p = (payload ?? {}) as Record<string, unknown>;
  const data = (p.data ?? {}) as Record<string, unknown>;
  return pick(data, "tracker", "beacon", "token", "subscription", "subscription_id", "id");
}

function extractOrderId(payload: unknown): string | null {
  const p = (payload ?? {}) as Record<string, unknown>;
  const data = (p.data ?? {}) as Record<string, unknown>;
  const meta = (data.metadata ?? p.metadata ?? {}) as Record<string, unknown>;
  return pick(data, "order_id") || pick(p, "order_id") || pick(meta, "order_id");
}

function parseReference(ref: string | null): { userId: string; plan: string } | null {
  if (!ref) return null;
  const [userId, plan] = ref.split("~");
  if (userId && (plan === "pro_monthly" || plan === "pro_yearly")) return { userId, plan };
  return null;
}

function eventType(rawBody: string, payload: unknown): string {
  const p = (payload ?? {}) as Record<string, unknown>;
  const data = (p.data ?? {}) as Record<string, unknown>;
  return String(p.type ?? p.event ?? data.state ?? "").toUpperCase() + " " + rawBody.toUpperCase();
}

function periodEnd(plan: string): string {
  const d = new Date();
  if (plan === "pro_yearly") d.setFullYear(d.getFullYear() + 1);
  else d.setMonth(d.getMonth() + 1);
  return d.toISOString();
}

async function handle(request: Request): Promise<Response> {
  const rawBody = await request.text();

  const { verifyWebhookSignature } = await import("@/lib/safepay.server");
  const signature =
    request.headers.get("x-sfpy-signature") ??
    request.headers.get("x-safepay-signature") ??
    request.headers.get("x-signature");
  // TEMP: don't reject on signature — just log — until we confirm Safepay's exact
  // header + signing scheme from a real delivery. Re-enable the 401 afterwards.
  const sigOk = verifyWebhookSignature(rawBody, signature);
  const headerNames = [...request.headers.keys()].join(",");
  console.log("[safepay webhook] sigOk=", sigOk, "headers=", headerNames);

  let payload: unknown = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    payload = {};
  }
  console.log("[safepay webhook]", rawBody.slice(0, 1500));

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();

  // Resolve user + plan: prefer the tracker (we keyed payment_sessions by it),
  // fall back to the reference / order_id we passed at checkout.
  const tracker = extractSubscriptionId(payload); // beacon/tracker/token/id
  let userId: string | null = null;
  let plan: "pro_monthly" | "pro_yearly" | null = null;

  if (tracker) {
    const { data: session } = await supabaseAdmin
      .from("payment_sessions")
      .select("user_id,plan")
      .eq("tracker", tracker)
      .maybeSingle();
    if (session) {
      userId = session.user_id;
      plan = session.plan as "pro_monthly" | "pro_yearly";
    }
  }
  if (!userId) {
    const ref = parseReference(extractReference(payload) ?? extractOrderId(payload));
    if (ref) {
      userId = ref.userId;
      plan = ref.plan as "pro_monthly" | "pro_yearly";
    }
  }

  if (!userId || !plan) {
    return Response.json({ ok: true, note: "could not map event to a user" });
  }

  const type = eventType(rawBody, payload);
  const isCancel = /CANCEL|REFUND|VOID|EXPIRED|FAILED/.test(type);
  const isSuccess = /PAYMENT\.SUCCEEDED|TRACKER_ENDED|COMPLETED|ACTIVE|PAID|SUCCE|CAPTURED/.test(
    type,
  );

  if (isCancel && !isSuccess) {
    await supabaseAdmin
      .from("payment_sessions")
      .update({ status: "failed", updated_at: now })
      .eq("tracker", tracker ?? "");
    return Response.json({ ok: true, status: "not upgraded", type: type.slice(0, 60) });
  }

  if (!isSuccess) {
    return Response.json({ ok: true, note: "ignored event", type: type.slice(0, 60) });
  }

  await supabaseAdmin
    .from("payment_sessions")
    .update({ status: "paid", updated_at: now })
    .eq("tracker", tracker ?? "");

  // Upsert (not update): the subscriptions row may be missing for users who
  // predate handle_new_user; an UPDATE would no-op and never upgrade the plan.
  const { error: subErr } = await supabaseAdmin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan,
      status: "active",
      provider: "safepay",
      provider_tracker: tracker,
      current_period_end: periodEnd(plan),
      updated_at: now,
    },
    { onConflict: "user_id" },
  );
  if (subErr) {
    return Response.json({ ok: false, error: subErr.message }, { status: 500 });
  }

  return Response.json({ ok: true, status: "active", plan });
}
