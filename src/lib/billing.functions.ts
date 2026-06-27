import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const CheckoutInput = z.object({
  plan: z.enum(["pro_monthly", "pro_yearly"]),
});

// Creates a Lemon Squeezy hosted checkout for the chosen plan and returns its
// URL. Our user_id + plan ride along in the checkout's custom data so the
// webhook can map the resulting subscription back to this user.
export const createCheckout = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => CheckoutInput.parse(data))
  .handler(async ({ data, context }) => {
    const { createCheckout: createLemonCheckout, getLemonConfig } = await import(
      "@/lib/lemonsqueezy.server"
    );

    const { siteUrl } = getLemonConfig();
    const url = await createLemonCheckout({
      plan: data.plan,
      userId: context.userId,
      redirectUrl: `${siteUrl}/billing?status=success`,
    });

    return { url };
  });

// Reads the current subscription from our DB. Lemon Squeezy webhooks are the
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
