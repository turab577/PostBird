// Lemon Squeezy billing helpers (server-only — reads the secret API key).
//
// Lemon Squeezy is a Merchant of Record: it onboards individuals (no registered
// business required), handles tax/VAT, and fires reliable HMAC-signed webhooks.
//
// Flow:
//   1. createCheckout() → POST /v1/checkouts with our user_id + plan in
//      `checkout_data.custom`. Returns a hosted checkout URL.
//   2. Buyer pays; Lemon Squeezy fires subscription_* webhooks that echo our
//      custom data back in `meta.custom_data` — that's how we map to the user.
import crypto from "node:crypto";

const API_BASE = "https://api.lemonsqueezy.com/v1";

export function getLemonConfig() {
  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  if (!apiKey) throw new Error("LEMONSQUEEZY_API_KEY is not set.");
  const storeId = process.env.LEMONSQUEEZY_STORE_ID;
  if (!storeId) throw new Error("LEMONSQUEEZY_STORE_ID is not set.");
  const siteUrl = process.env.VITE_SITE_URL || "https://post-bird-lemon.vercel.app";
  return {
    apiKey,
    storeId,
    siteUrl,
    webhookSecret: process.env.LEMONSQUEEZY_WEBHOOK_SECRET,
    variantMonthly: process.env.LEMONSQUEEZY_VARIANT_MONTHLY,
    variantYearly: process.env.LEMONSQUEEZY_VARIANT_YEARLY,
  };
}

export type Plan = "pro_monthly" | "pro_yearly";

// The Lemon Squeezy variant (price) ID backing each plan.
export function variantId(plan: Plan): string | null {
  const c = getLemonConfig();
  const id = plan === "pro_monthly" ? c.variantMonthly : c.variantYearly;
  return id || null;
}

// Reverse map: a webhook's variant_id → our plan key.
export function planForVariant(variant: string | number | null): Plan | null {
  if (variant == null) return null;
  const v = String(variant);
  const c = getLemonConfig();
  if (c.variantMonthly && v === c.variantMonthly) return "pro_monthly";
  if (c.variantYearly && v === c.variantYearly) return "pro_yearly";
  return null;
}

// Create a hosted checkout and return its URL.
export async function createCheckout(opts: {
  plan: Plan;
  userId: string;
  email?: string | null;
  redirectUrl: string;
}): Promise<string> {
  const { apiKey, storeId } = getLemonConfig();
  const variant = variantId(opts.plan);
  if (!variant) throw new Error(`No Lemon Squeezy variant configured for ${opts.plan}.`);

  const body = {
    data: {
      type: "checkouts",
      attributes: {
        checkout_data: {
          email: opts.email || undefined,
          custom: { user_id: opts.userId, plan: opts.plan },
        },
        product_options: {
          redirect_url: opts.redirectUrl,
          receipt_button_text: "Back to Postbird",
        },
        checkout_options: { embed: false },
      },
      relationships: {
        store: { data: { type: "stores", id: String(storeId) } },
        variant: { data: { type: "variants", id: String(variant) } },
      },
    },
  };

  const res = await fetch(`${API_BASE}/checkouts`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: "application/vnd.api+json",
      "Content-Type": "application/vnd.api+json",
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Lemon Squeezy checkout failed (${res.status}): ${text.slice(0, 300)}`);
  }
  const json = (await res.json()) as { data?: { attributes?: { url?: string } } };
  const url = json?.data?.attributes?.url;
  if (!url) throw new Error("Lemon Squeezy checkout returned no URL.");
  return url;
}

// Verify a webhook's X-Signature header (hex HMAC-SHA256 of the raw body).
// If no webhook secret is configured, skip verification (dev only).
export function verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
  const { webhookSecret } = getLemonConfig();
  if (!webhookSecret) return true;
  if (!signature) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
