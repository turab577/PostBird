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

// Authoritative upgrade path (does NOT rely on Safepay webhooks/redirect):
// checks each pending payment_sessions row's real state at Safepay and, if paid,
// marks it paid and upgrades the subscription. Safe to call on every billing
// page load. Uses the admin client because subscriptions are not user-writable.
export const syncSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getOrderState, isPaidState } = await import("@/lib/safepay.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();

    const { data: pending } = await supabaseAdmin
      .from("payment_sessions")
      .select("tracker,plan")
      .eq("user_id", context.userId)
      .eq("status", "pending");

    let upgraded: string | null = null;
    for (const s of pending ?? []) {
      const state = await getOrderState(s.tracker);
      if (!isPaidState(state)) continue;

      await supabaseAdmin
        .from("payment_sessions")
        .update({ status: "paid", updated_at: now })
        .eq("tracker", s.tracker);

      const end = new Date();
      if (s.plan === "pro_yearly") end.setFullYear(end.getFullYear() + 1);
      else end.setMonth(end.getMonth() + 1);

      // Upsert (not update): a subscriptions row may not exist for users who
      // predate the handle_new_user trigger. An UPDATE would match 0 rows
      // silently, leaving the plan on "free" while we still report success.
      const { error } = await supabaseAdmin.from("subscriptions").upsert(
        {
          user_id: context.userId,
          plan: s.plan,
          status: "active",
          provider: "safepay",
          provider_tracker: s.tracker,
          current_period_end: end.toISOString(),
          updated_at: now,
        },
        { onConflict: "user_id" },
      );
      if (error) throw new Error(`Failed to upgrade subscription: ${error.message}`);

      upgraded = s.plan;
    }

    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("plan,status,current_period_end")
      .eq("user_id", context.userId)
      .maybeSingle();

    return {
      upgraded,
      plan: sub?.plan ?? "free",
      current_period_end: sub?.current_period_end ?? null,
    };
  });
