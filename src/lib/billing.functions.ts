import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { REFUND_WINDOW_DAYS, withinRefundWindow } from "@/lib/plan";

// Refund flow: for a user on an active paid plan, attempt a money-back refund of
// their latest transaction, cancel the Paddle subscription so it stops renewing,
// then immediately downgrade the local subscription to Free. The downgrade always
// happens even if the provider calls fail (they're best-effort), so the user is
// reliably "shifted toward the free plan" as soon as they click.
export const requestRefund = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("plan,status,provider,provider_tracker,current_period_end")
      .eq("user_id", context.userId)
      .maybeSingle();

    const plan = sub?.plan ?? "free";
    if (plan === "free") {
      throw new Error("You don't have an active paid plan to refund.");
    }

    // 14-day money-back guarantee: refunds are self-serve only within the window.
    if (!withinRefundWindow(plan, sub?.current_period_end)) {
      throw new Error(
        `The ${REFUND_WINDOW_DAYS}-day money-back window for this plan has passed. ` +
          "Contact support if you need help with your subscription.",
      );
    }

    // Best-effort provider actions — never block the downgrade on their outcome.
    let refunded = false;
    if (sub?.provider === "paddle" && sub.provider_tracker) {
      const { cancelSubscription, refundLatestTransaction } = await import("@/lib/paddle.server");
      try {
        refunded = await refundLatestTransaction(sub.provider_tracker);
      } catch (err) {
        console.error("Refund attempt failed:", err);
      }
      try {
        await cancelSubscription(sub.provider_tracker);
      } catch (err) {
        console.error("Subscription cancel failed:", err);
      }
    }

    const { error } = await supabaseAdmin
      .from("subscriptions")
      .update({ plan: "free", status: "canceled", updated_at: new Date().toISOString() })
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);

    return { ok: true as const, refunded };
  });

// Reads the current subscription from our DB. Paddle webhooks are the
// authoritative upgrade path; this just lets the billing page reconcile after a
// checkout return / poll while the webhook lands. `upgraded` is non-null whenever
// the user is on a paid plan, so the page can show the confirmation toast.
export const syncSubscription = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: sub } = await supabaseAdmin
      .from("subscriptions")
      .select("plan,status,current_period_end")
      .eq("user_id", context.userId)
      .maybeSingle();

    const plan = sub?.plan ?? "free";
    return {
      upgraded: plan !== "free" ? plan : null,
      plan,
      current_period_end: sub?.current_period_end ?? null,
    };
  });
