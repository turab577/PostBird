// Safepay subscription-checkout helpers (server-only — reads secret keys).
//
// Reference: Safepay's official node SDK (@sfpy/node-sdk). Recurring flow:
//   1. POST {api}/client/passport/v1/token  header X-SFPY-MERCHANT-SECRET: <secret>
//      -> { data: "<auth_token>" }
//   2. Redirect buyer to:
//      {checkout}/subscribe?plan_id=&auth_token=&env=&cancel_url=&redirect_url=&reference=
//   Safepay then charges the plan on its recurring schedule and fires
//   subscription.* webhooks.
import crypto from "node:crypto";

export type SafepayEnv = "sandbox" | "production";

export function getSafepayConfig() {
  const env = (process.env.SAFEPAY_ENVIRONMENT as SafepayEnv) || "sandbox";
  const secret = process.env.SAFEPAY_SECRET_KEY;
  if (!secret) throw new Error("SAFEPAY_SECRET_KEY is not set.");
  const publicKey = process.env.SAFEPAY_PUBLIC_KEY || process.env.VITE_SAFEPAY_PUBLIC_KEY || secret;
  const apiBase =
    env === "production" ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com";
  const checkoutBase =
    env === "production"
      ? "https://getsafepay.com/checkout"
      : "https://sandbox.api.getsafepay.com/checkout";
  const siteUrl = process.env.VITE_SITE_URL || "https://post-bird-lemon.vercel.app";
  return {
    env,
    secret,
    publicKey,
    apiBase,
    checkoutBase,
    siteUrl,
    webhookSecret: process.env.SAFEPAY_WEBHOOK_SECRET,
  };
}

// Safepay subscription plan IDs. Defaults match the dashboard product IDs
// (monthly=1, yearly=2); override via env if the API expects different IDs.
export function planId(plan: "pro_monthly" | "pro_yearly"): string {
  return plan === "pro_monthly"
    ? process.env.SAFEPAY_PLAN_MONTHLY || "1"
    : process.env.SAFEPAY_PLAN_YEARLY || "2";
}

// Display price (PKR/USD major units) from VITE_ env. Null if unconfigured.
export function planAmount(plan: "pro_monthly" | "pro_yearly"): number | null {
  const raw =
    plan === "pro_monthly" ? process.env.VITE_PRO_MONTHLY_PRICE : process.env.VITE_PRO_YEARLY_PRICE;
  const n = Number(raw);
  return raw && Number.isFinite(n) && n > 0 ? n : null;
}

// Create a one-time order and return its tracker (beacon) token.
export async function initOrder(amount: number, currency = "USD"): Promise<string> {
  const { apiBase, publicKey, env } = getSafepayConfig();
  const res = await fetch(`${apiBase}/order/v1/init`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client: publicKey, amount, currency, environment: env }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Safepay init failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: { token?: string } };
  const token = json?.data?.token;
  if (!token) throw new Error("Safepay init returned no tracker token.");
  return token;
}

// Hosted one-time card checkout (no customer Safepay login). Needs the merchant
// passport token (tbt) for authorization.
export function checkoutUrl(opts: {
  tracker: string;
  tbt: string;
  orderId: string;
  redirectUrl: string;
  cancelUrl: string;
}): string {
  const { checkoutBase, env } = getSafepayConfig();
  const q = new URLSearchParams({
    env,
    beacon: opts.tracker,
    tbt: opts.tbt,
    source: "postbird",
    order_id: opts.orderId,
    redirect_url: opts.redirectUrl,
    cancel_url: opts.cancelUrl,
  });
  return `${checkoutBase}/pay?${q.toString()}`;
}

// Fetch an order's current state from Safepay (authoritative — no webhook needed).
// A completed payment has state "TRACKER_ENDED".
export async function getOrderState(tracker: string): Promise<string | null> {
  const { apiBase, secret } = getSafepayConfig();
  const res = await fetch(`${apiBase}/order/v1/${tracker}`, {
    headers: { "X-SFPY-MERCHANT-SECRET": secret },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: { state?: string } };
  return json?.data?.state ?? null;
}

export function isPaidState(state: string | null): boolean {
  if (!state) return false;
  return /TRACKER_ENDED|PAID|COMPLETED|CAPTURED|SUCCE/i.test(state);
}

// Get a merchant auth token (passport) used to authorize checkout.
export async function createPassportToken(): Promise<string> {
  const { apiBase, secret } = getSafepayConfig();
  const res = await fetch(`${apiBase}/client/passport/v1/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-SFPY-MERCHANT-SECRET": secret },
    body: "{}",
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Safepay passport token failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: string };
  if (!json?.data) throw new Error("Safepay passport token response had no token.");
  return json.data;
}

// Build the hosted subscription checkout redirect URL.
export function subscriptionCheckoutUrl(opts: {
  planId: string;
  authToken: string;
  redirectUrl: string;
  cancelUrl: string;
  reference: string;
}): string {
  const { checkoutBase, env } = getSafepayConfig();
  const q = new URLSearchParams({
    plan_id: opts.planId,
    auth_token: opts.authToken,
    env,
    cancel_url: opts.cancelUrl,
    redirect_url: opts.redirectUrl,
    reference: opts.reference,
  });
  return `${checkoutBase}/subscribe?${q.toString()}`;
}

// Verify a webhook payload's HMAC-SHA256 signature against the shared secret.
// Skipped if no webhook secret is configured.
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const { webhookSecret } = getSafepayConfig();
  if (!webhookSecret) return true;
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
