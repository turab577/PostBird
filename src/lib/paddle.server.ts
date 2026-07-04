// Paddle Billing helpers (server-only — reads the secret API key).
//
// Paddle is a Merchant of Record: it handles tax/VAT, billing, and fires
// HMAC-signed webhooks. Unlike a redirect checkout, the buyer completes payment
// in Paddle.js's overlay on the client (see billing.tsx); the server's job is to
// (1) verify + apply webhooks and (2) cancel/refund on request.
//
// Flow:
//   1. Client opens Paddle.Checkout.open({ items:[{priceId}], customData:{user_id} }).
//   2. Buyer pays; Paddle fires transaction.completed + subscription.* webhooks
//      that echo our custom_data back in `data.custom_data` — that's how we map
//      to the user. The webhook is the authoritative grant path.
import crypto from "node:crypto";

export type Plan = "pro_monthly" | "pro_yearly";

export function getPaddleConfig() {
  const apiKey = process.env.PADDLE_API_KEY;
  if (!apiKey) throw new Error("PADDLE_API_KEY is not set.");
  const environment = process.env.PADDLE_ENVIRONMENT === "production" ? "production" : "sandbox";
  const apiBase =
    environment === "production" ? "https://api.paddle.com" : "https://sandbox-api.paddle.com";
  return {
    apiKey,
    environment,
    apiBase,
    webhookSecret: process.env.PADDLE_WEBHOOK_SECRET,
    priceMonthly: process.env.PADDLE_PRICE_MONTHLY || process.env.VITE_PADDLE_PRICE_MONTHLY,
    priceYearly: process.env.PADDLE_PRICE_YEARLY || process.env.VITE_PADDLE_PRICE_YEARLY,
  };
}

// Reverse map: a webhook item's price_id → our plan key.
export function planForPrice(priceId: string | null | undefined): Plan | null {
  if (!priceId) return null;
  const c = getPaddleConfig();
  if (c.priceMonthly && priceId === c.priceMonthly) return "pro_monthly";
  if (c.priceYearly && priceId === c.priceYearly) return "pro_yearly";
  return null;
}

function authHeaders() {
  const { apiKey } = getPaddleConfig();
  return {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
}

// Cancel a subscription immediately so it stops renewing and Pro access ends now.
// POST /subscriptions/{id}/cancel  { effective_from: "immediately" }
export async function cancelSubscription(subscriptionId: string): Promise<void> {
  const { apiBase } = getPaddleConfig();
  const res = await fetch(`${apiBase}/subscriptions/${subscriptionId}/cancel`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ effective_from: "immediately" }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Paddle cancel failed (${res.status}): ${text.slice(0, 300)}`);
  }
}

// Best-effort money-back: full-refund the most recent completed transaction for a
// subscription via a Paddle adjustment. Returns true only if a refund was
// actually requested. Any API-shape mismatch or non-refundable state resolves to
// false rather than throwing, so the caller's downgrade-to-free always proceeds.
export async function refundLatestTransaction(subscriptionId: string): Promise<boolean> {
  const { apiBase } = getPaddleConfig();
  const headers = authHeaders();

  const listRes = await fetch(
    `${apiBase}/transactions?subscription_id=${subscriptionId}&status=completed&order_by=created_at[DESC]&per_page=1`,
    { headers },
  );
  if (!listRes.ok) return false;

  const json = (await listRes.json()) as {
    data?: { id?: string; items?: { id?: string }[]; details?: { line_items?: { id?: string }[] } }[];
  };
  const txn = json?.data?.[0];
  const txnId = txn?.id;
  // Adjustment line items reference transaction *line item* ids.
  const lineItemIds = (txn?.details?.line_items ?? txn?.items ?? [])
    .map((li) => li?.id)
    .filter((id): id is string => Boolean(id));
  if (!txnId || lineItemIds.length === 0) return false;

  const refundRes = await fetch(`${apiBase}/adjustments`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      action: "refund",
      transaction_id: txnId,
      reason: "Customer requested a refund.",
      items: lineItemIds.map((id) => ({ item_id: id, type: "full" })),
    }),
  });
  return refundRes.ok;
}

// Verify a Paddle webhook's `Paddle-Signature` header.
// Header form: `ts=<unix>;h1=<hex hmac>`. The signed payload is `${ts}:${rawBody}`,
// HMAC-SHA256 keyed by the webhook signing secret. If no secret is configured,
// skip verification (dev only).
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const { webhookSecret } = getPaddleConfig();
  if (!webhookSecret) return true;
  if (!signature) return false;

  const parts = Object.fromEntries(
    signature.split(";").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    }),
  );
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;

  const expected = crypto
    .createHmac("sha256", webhookSecret)
    .update(`${ts}:${rawBody}`)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(h1, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
