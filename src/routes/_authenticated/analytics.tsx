import { createFileRoute } from "@tanstack/react-router";
import { BarChart3 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Postbird" }] }),
  component: AnalyticsPage,
});

function AnalyticsPage() {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      <h1 className="text-3xl font-bold tracking-tight">Analytics</h1>
      <p className="text-text-muted">Engagement insights and growth trends.</p>
      <div className="mt-12 grid place-items-center rounded-2xl border border-dashed border-border-subtle bg-surface/50 p-16 text-center">
        <BarChart3 className="size-10 text-accent-indigo" />
        <h2 className="mt-4 text-lg font-semibold">Analytics arrive with Pro</h2>
        <p className="mt-2 max-w-sm text-sm text-text-muted">
          Real engagement metrics unlock once LinkedIn publishing is live and connected to your account.
        </p>
      </div>
    </div>
  );
}
