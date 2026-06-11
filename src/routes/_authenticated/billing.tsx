import { createFileRoute, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CreditCard, Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/billing")({
  head: () => ({ meta: [{ title: "Billing — Postbird" }] }),
  component: BillingPage,
});

function BillingPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { data: sub } = useQuery({
    queryKey: ["subscription", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("plan")
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });

  return (
    <div className="p-4 sm:p-6 md:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
      <p className="text-text-muted">Manage your Postbird plan.</p>

      <div className="mt-8 max-w-md rounded-2xl border border-accent-indigo/30 bg-surface p-6">
        <div className="flex items-center gap-2 text-accent-indigo">
          <CreditCard className="size-4" />
          <span className="text-xs font-bold uppercase tracking-wider">Current Plan</span>
        </div>
        <p className="mt-2 text-2xl font-bold capitalize">
          {sub?.plan?.replace("_", " ") ?? "Free"}
        </p>
        <ul className="mt-4 space-y-2 text-sm text-text-muted">
          <li className="flex gap-2"><Check className="size-4 text-emerald-400" /> Up to 10 scheduled posts</li>
          <li className="flex gap-2"><Check className="size-4 text-emerald-400" /> Schedule 7 days ahead</li>
          <li className="flex gap-2"><Check className="size-4 text-emerald-400" /> AI generation</li>
        </ul>
        <Button className="mt-6 w-full" disabled>
          Upgrade — coming soon
        </Button>
        <p className="mt-2 text-center text-xs text-text-muted">Stripe checkout wires up in the next phase.</p>
      </div>
    </div>
  );
}
