import { createFileRoute, useRouteContext, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { createCheckout, syncSubscription } from "@/lib/billing.functions";
import { CreditCard, Check, Loader2, Sparkles, ShieldCheck, Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { toast } from "sonner";

const search = z.object({
  status: z.enum(["success", "cancelled"]).optional(),
  tracker: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/billing")({
  validateSearch: search,
  head: () => ({ meta: [{ title: "Billing — Postbird" }] }),
  component: BillingPage,
});

const MONTHLY_PRICE = import.meta.env.VITE_PRO_MONTHLY_PRICE as string | undefined;
const YEARLY_PRICE = import.meta.env.VITE_PRO_YEARLY_PRICE as string | undefined;

type PlanKey = "free" | "pro_monthly" | "pro_yearly";

const PLANS: {
  key: PlanKey;
  name: string;
  price?: string;
  period: string;
  features: string[];
}[] = [
  {
    key: "free",
    name: "Free",
    price: "$0",
    period: "forever",
    features: ["3 scheduled posts", "5 AI generations / day", "Manual posting only"],
  },
  {
    key: "pro_monthly",
    name: "Pro Monthly",
    price: MONTHLY_PRICE ? `$${MONTHLY_PRICE}` : undefined,
    period: "per month",
    features: ["Unlimited scheduled posts", "Auto Loop automation", "Priority AI generation"],
  },
  {
    key: "pro_yearly",
    name: "Pro Yearly",
    price: YEARLY_PRICE ? `$${YEARLY_PRICE}` : undefined,
    period: "per year",
    features: ["Everything in Pro Monthly", "2 months free", "Best value"],
  },
];

function BillingPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { status, tracker } = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const checkoutFn = useServerFn(createCheckout);
  const syncFn = useServerFn(syncSubscription);

  const { data: sub } = useQuery({
    queryKey: ["subscription", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("plan,status,current_period_end")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });

  // Reconciles the subscription from our DB (the Lemon Squeezy webhook is the
  // authoritative upgrade path). `mode` controls user-facing feedback:
  //  - "silent": background reconcile on load — never toasts (syncSubscription
  //    reports `upgraded` for ANY paid plan, so an unconditional toast here would
  //    fire on every visit for Pro users).
  //  - "return": checkout-return path — confirm only once an upgrade is seen.
  //  - "verify": manual "Already paid?" click — give feedback either way.
  type SyncMode = "silent" | "return" | "verify";
  const syncMut = useMutation({
    mutationFn: (_mode: SyncMode) => syncFn({}),
    onSuccess: (r, mode) => {
      qc.invalidateQueries({ queryKey: ["subscription", user.id] });
      if (r.upgraded) {
        if (mode !== "silent")
          // Stable id so the checkout-return retries / polling don't stack toasts.
          toast.success("Payment confirmed — you're on Pro!", { id: "pro-confirmed" });
      } else if (mode === "verify") {
        toast.info("No active subscription found yet. If you just paid, give it a moment.");
      }
    },
  });

  // While checkout is open in another tab, poll our DB (via syncSubscription)
  // until the webhook flips the plan to Pro.
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  function stopPolling() {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }
  function startPolling() {
    stopPolling();
    let tries = 0;
    pollRef.current = setInterval(async () => {
      tries += 1;
      try {
        const r = await syncFn({});
        if (r.upgraded || r.plan !== "free") {
          stopPolling();
          qc.invalidateQueries({ queryKey: ["subscription", user.id] });
          toast.success("Payment confirmed — you're on Pro!", { id: "pro-confirmed" });
        }
      } catch {
        /* keep polling */
      }
      if (tries >= 60) stopPolling(); // ~4 min at 4s
    }, 4000);
  }
  useEffect(() => stopPolling, []);

  // On mount: reconcile the subscription. After a success return, poll a few
  // extra times to absorb webhook latency.
  useEffect(() => {
    if (status === "cancelled") toast.error("Checkout cancelled.");

    // After a checkout return, announce the upgrade once it lands; otherwise the
    // load-time reconcile stays silent.
    const mode: SyncMode = status === "success" ? "return" : "silent";
    const runs = status === "success" ? [0, 3000, 8000] : [0];
    const timers = runs.map((d) => setTimeout(() => syncMut.mutate(mode), d));

    if (status) navigate({ to: "/billing", replace: true });
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, tracker]);

  const upgradeMut = useMutation({
    mutationFn: (plan: "pro_monthly" | "pro_yearly") => checkoutFn({ data: { plan } }),
    onSuccess: (res) => {
      // Open the hosted checkout in a new tab; keep this tab and poll for upgrade.
      window.open(res.url, "_blank", "noopener,noreferrer");
      startPolling();
      toast.message("Complete payment in the new tab — this page updates automatically.");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const currentPlan = (sub?.plan ?? "free") as PlanKey;

  return (
    <div className="relative overflow-y-auto">
      {/* Ambient glow — anchors the page in the premium design language. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden"
      >
        <div className="pb-aurora-a absolute -left-24 -top-32 size-[460px] rounded-full bg-accent-indigo/20 blur-[120px]" />
        <div className="pb-aurora-b absolute right-0 -top-24 size-[380px] rounded-full bg-accent-emerald/10 blur-[120px]" />
      </div>

      <div className="relative p-4 sm:p-6 md:p-8">
        <PageHeader
          eyebrow="Billing"
          icon={CreditCard}
          title="Plans & subscription"
          subtitle="Manage your Postbird plan."
        />

        {/* Current plan banner */}
        <div className="mb-8 flex flex-wrap items-center gap-3 rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/15 via-surface to-surface p-4 sm:p-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-indigo/15 text-accent-indigo ring-1 ring-inset ring-accent-indigo/25">
            <CreditCard className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-widest text-accent-indigo">
              Current plan
            </p>
            <p className="text-sm font-semibold capitalize">{currentPlan.replace("_", " ")}</p>
          </div>
          {sub?.current_period_end && currentPlan !== "free" && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-text-muted">
              Renews {new Date(sub.current_period_end).toLocaleDateString()}
            </span>
          )}
          {currentPlan === "free" && (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-7 text-xs"
              onClick={() => syncMut.mutate("verify")}
              disabled={syncMut.isPending}
            >
              {syncMut.isPending ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                "Already paid? Verify"
              )}
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
          {PLANS.map((plan) => {
            const isCurrent = plan.key === currentPlan;
            const isPro = plan.key !== "free";
            const isPopular = plan.key === "pro_monthly";
            return (
              <div
                key={plan.key}
                className={
                  isPopular
                    ? "group relative flex flex-col overflow-hidden rounded-3xl border border-accent-indigo/40 bg-gradient-to-br from-accent-indigo/15 via-surface to-surface p-6 ring-1 ring-inset ring-accent-indigo/10 md:-translate-y-1 md:shadow-xl md:shadow-accent-indigo/20"
                    : "group relative flex flex-col overflow-hidden rounded-2xl border bg-surface p-6 " +
                      (isCurrent ? "border-accent-indigo/60" : "border-border-subtle")
                }
              >
                {isPopular ? (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-accent-indigo/25 blur-3xl transition-opacity duration-500 group-hover:opacity-80"
                  />
                ) : (
                  <div className="pb-border-glow" />
                )}

                <div className="relative flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {isPopular && (
                        <span className="flex size-9 items-center justify-center rounded-xl bg-accent-indigo/20 text-accent-indigo ring-1 ring-inset ring-accent-indigo/30">
                          <Crown className="size-4" />
                        </span>
                      )}
                      <h2 className="text-lg font-bold">{plan.name}</h2>
                    </div>
                    {isPopular && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.08] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-indigo">
                        <Sparkles className="size-3" /> Most popular
                      </span>
                    )}
                    {!isPopular && isCurrent && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-emerald/30 bg-accent-emerald/[0.08] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-emerald">
                        Current
                      </span>
                    )}
                  </div>

                  <div className="mt-4 flex items-baseline gap-1.5">
                    <span className="text-4xl font-bold tabular-nums tracking-tight">
                      {plan.price ?? "—"}
                    </span>
                    <span className="text-sm text-text-muted">/ {plan.period}</span>
                  </div>

                  <ul className="mt-5 flex-1 space-y-3 text-sm">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md bg-accent-emerald/10 text-accent-emerald ring-1 ring-inset ring-accent-emerald/20">
                          <Check className="size-3" />
                        </span>
                        <span className="text-foreground/90">{f}</span>
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <Button className="mt-6 w-full" variant="outline" disabled>
                      Current plan
                    </Button>
                  ) : isPro ? (
                    <Button
                      className={
                        "mt-6 w-full" +
                        (isPopular ? " pb-shimmer shadow-lg shadow-accent-indigo/30" : "")
                      }
                      variant={isPopular ? "default" : "outline"}
                      onClick={() => upgradeMut.mutate(plan.key as "pro_monthly" | "pro_yearly")}
                      disabled={upgradeMut.isPending || !plan.price}
                    >
                      {upgradeMut.isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : plan.price ? (
                        `Upgrade to ${plan.name}`
                      ) : (
                        "Price not set"
                      )}
                    </Button>
                  ) : (
                    <Button className="mt-6 w-full" variant="outline" disabled>
                      Free
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-text-muted">
          <ShieldCheck className="size-3.5 text-accent-emerald" />
          Payments secured by Lemon Squeezy. Cards and local payment methods supported.
        </p>
      </div>
    </div>
  );
}
