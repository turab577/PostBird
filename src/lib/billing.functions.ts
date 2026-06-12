import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const CheckoutInput = z.object({
  plan: z.enum(["pro_monthly", "pro_yearly"]),
});

// Creates a Safepay checkout session for the chosen plan and returns the hosted
// checkout URL for the client to redirect to. A pending payment_sessions row is
// recorded so the webhook can map the payment back to this user + plan.
export const createCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => CheckoutInput.parse(data))
  .handler(async ({ data, context }) => {
    const { initOrder, createPassportToken, checkoutUrl, planAmount, getSafepayConfig } =
      await import("@/lib/safepay.server");

    const amount = planAmount(data.plan);
    if (!amount) throw new Error("Plan price is not configured. Set the price env vars.");

    // One-time card checkout (no customer Safepay login). tbt authorizes it.
    const tracker = await initOrder(amount);
    const tbt = await createPassportToken();

    // Record a pending session keyed by the tracker (RLS: user owns the row).
    await context.supabase.from("payment_sessions").upsert(
      {
        tracker,
        user_id: context.userId,
        plan: data.plan,
        amount,
        currency: "USD",
        status: "pending",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tracker" },
    );

    const { siteUrl } = getSafepayConfig();
    const url = checkoutUrl({
      tracker,
      tbt,
      orderId: `${context.userId}~${data.plan}`,
      redirectUrl: `${siteUrl}/billing?status=success&tracker=${tracker}`,
      cancelUrl: `${siteUrl}/billing?status=cancelled`,
    });

    return { url };
  });

// Called when the user returns from Safepay (?tracker=). Confirms the payment
// status from our payment_sessions row and reports the current plan. The webhook
// is the source of truth that flips the row to 'paid' + upgrades the plan; this
// just surfaces the result to the returning user.
export const checkoutStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ tracker: z.string() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: row } = await context.supabase
      .from("payment_sessions")
      .select("status,plan")
      .eq("tracker", data.tracker)
      .eq("user_id", context.userId)
      .maybeSingle();
    return { status: row?.status ?? "unknown", plan: row?.plan ?? null };
  });
