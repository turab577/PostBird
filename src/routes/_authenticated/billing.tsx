import { createFileRoute, useRouteContext, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { createCheckout, syncSubscription } from "@/lib/billing.functions";
import { CreditCard, Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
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

  // Verifies any pending payment directly against Safepay and upgrades. Runs on
  // load (catches returns even when Safepay doesn't redirect/webhook) and via the
  // manual "I've paid" button.
  const syncMut = useMutation({
    mutationFn: () => syncFn({}),
    onSuccess: (r) => {
      if (r.upgraded) toast.success("Payment confirmed — you're on Pro!");
      qc.invalidateQueries({ queryKey: ["subscription", user.id] });
    },
  });

  // While checkout is open in another tab, poll Safepay (via syncSubscription)
  // until the plan flips to Pro — no dependency on Safepay redirect/webhook.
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
          toast.success("Payment confirmed — you're on Pro!");
        }
      } catch {
        /* keep polling */
      }
      if (tries >= 60) stopPolling(); // ~4 min at 4s
    }, 4000);
  }
  useEffect(() => stopPolling, []);

  // On mount: reconcile any pending payment (catches returns even without a
  // redirect). Poll a few extra times right after a success return.
  useEffect(() => {
    if (status === "cancelled") toast.error("Checkout cancelled.");

    const runs = status === "success" ? [0, 3000, 8000] : [0];
    const timers = runs.map((d) => setTimeout(() => syncMut.mutate(), d));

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
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Billing</h1>
        <p className="text-sm text-text-muted sm:text-base">Manage your Postbird plan.</p>
      </div>

      <div className="mb-8 flex items-center gap-2 rounded-2xl border border-accent-indigo/30 bg-surface p-4">
        <CreditCard className="size-4 text-accent-indigo" />
        <span className="text-xs font-bold uppercase tracking-wider text-accent-indigo">
          Current plan:
        </span>
        <span className="text-sm font-semibold capitalize">{currentPlan.replace("_", " ")}</span>
        {sub?.current_period_end && currentPlan !== "free" && (
          <span className="ml-auto text-xs text-text-muted">
            Renews {new Date(sub.current_period_end).toLocaleDateString()}
          </span>
        )}
        {currentPlan === "free" && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto h-7 text-xs"
            onClick={() => syncMut.mutate()}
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {PLANS.map((plan) => {
          const isCurrent = plan.key === currentPlan;
          const isPro = plan.key !== "free";
          return (
            <div
              key={plan.key}
              className={
                "flex flex-col rounded-2xl border bg-surface p-6 " +
                (isCurrent ? "border-accent-indigo" : "border-border-subtle")
              }
            >
              <h2 className="text-lg font-bold">{plan.name}</h2>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-bold">{plan.price ?? "—"}</span>
                <span className="text-sm text-text-muted">/ {plan.period}</span>
              </div>
              <ul className="mt-4 flex-1 space-y-2 text-sm text-text-muted">
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-2">
                    <Check className="size-4 shrink-0 text-emerald-400" /> {f}
                  </li>
                ))}
              </ul>

              {isCurrent ? (
                <Button className="mt-6 w-full" variant="outline" disabled>
                  Current plan
                </Button>
              ) : isPro ? (
                <Button
                  className="mt-6 w-full"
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
          );
        })}
      </div>

      <p className="mt-6 text-center text-xs text-text-muted">
        Payments secured by Safepay. Cards and local payment methods supported.
      </p>
    </div>
  );
}
