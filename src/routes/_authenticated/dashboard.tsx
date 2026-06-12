import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Plus, Calendar as CalIcon, CheckCircle2, AlertCircle, Sparkles } from "lucide-react";
import { format, startOfWeek, addDays, isToday, isSameDay } from "date-fns";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Postbird" }] }),
  component: DashboardPage,
});

type Post = {
  id: string;
  content: string;
  status: string;
  scheduled_at: string | null;
  published_at: string | null;
  hashtags: string[];
  ai_generated: boolean;
};

function DashboardPage() {
  const { data: posts = [] } = useQuery({
    queryKey: ["posts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("posts")
        .select("id,content,status,scheduled_at,published_at,hashtags,ai_generated")
        .order("scheduled_at", { ascending: true, nullsFirst: false });
      return (data ?? []) as Post[];
    },
  });

  const counts = {
    scheduled: posts.filter((p) => p.status === "scheduled").length,
    published: posts.filter((p) => p.status === "published").length,
    failed: posts.filter((p) => p.status === "failed").length,
    ai: posts.filter((p) => p.ai_generated).length,
  };

  const upcoming = posts.filter((p) => p.status === "scheduled" && p.scheduled_at).slice(0, 5);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Performance Overview</h1>
          <p className="text-sm text-text-muted sm:text-base">Your content reach this week.</p>
        </div>
        <Button asChild className="w-full shadow-lg shadow-accent-indigo/30 sm:w-auto">
          <Link to="/create">
            <Plus className="size-4" /> New Schedule
          </Link>
        </Button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-6 md:grid-cols-4">
        <StatCard label="Scheduled" value={counts.scheduled} icon={CalIcon} />
        <StatCard
          label="Published"
          value={counts.published}
          icon={CheckCircle2}
          accent="text-accent-indigo"
        />
        <StatCard label="Failed" value={counts.failed} icon={AlertCircle} accent="text-rose-500" />
        <StatCard
          label="AI-Generated"
          value={counts.ai}
          icon={Sparkles}
          accent="text-emerald-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="order-2 lg:order-1 lg:col-span-8">
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
            <div className="flex items-center justify-between border-b border-border-subtle bg-white/[0.02] p-4">
              <h2 className="font-semibold">Weekly Forecast</h2>
              <span className="text-xs text-text-muted">
                {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")}
              </span>
            </div>
            <div className="overflow-x-auto">
              <div className="grid h-72 min-w-[560px] grid-cols-7 sm:h-96">
                {days.map((day, i) => {
                  const dayPosts = posts.filter(
                    (p) => p.scheduled_at && isSameDay(new Date(p.scheduled_at), day),
                  );
                  const today = isToday(day);
                  return (
                    <div
                      key={i}
                      className={
                        "space-y-2 border-r border-border-subtle p-3 last:border-r-0 " +
                        (today ? "bg-white/[0.02]" : "")
                      }
                    >
                      <p
                        className={
                          "mb-3 text-[10px] font-bold uppercase " +
                          (today ? "text-foreground" : "text-text-muted")
                        }
                      >
                        {format(day, "EEE")}
                        {today ? " (Today)" : ""}
                      </p>
                      {dayPosts.map((p) => (
                        <div
                          key={p.id}
                          className="rounded-md border border-accent-indigo/20 bg-accent-indigo/10 p-2 text-[11px] leading-tight"
                        >
                          {format(new Date(p.scheduled_at!), "h:mm a")}
                          <div className="mt-1 line-clamp-2 text-text-muted">
                            {p.content.slice(0, 40)}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="order-1 space-y-6 lg:order-2 lg:col-span-4">
          <div className="rounded-2xl border border-accent-indigo/30 bg-zinc-900 p-6">
            <h3 className="mb-2 text-lg font-bold">Create with AI</h3>
            <p className="mb-4 text-sm text-text-muted">
              Drop in a topic and ship a polished post in seconds.
            </p>
            <Button asChild className="w-full">
              <Link to="/create">
                <Sparkles className="size-4" /> Generate a post
              </Link>
            </Button>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface p-6">
            <h3 className="mb-4 text-sm font-bold uppercase tracking-widest text-text-muted">
              Upcoming Queue
            </h3>
            <div className="space-y-4">
              {upcoming.length === 0 && (
                <p className="text-sm text-text-muted">
                  Nothing scheduled yet.{" "}
                  <Link to="/create" className="text-accent-indigo">
                    Create one →
                  </Link>
                </p>
              )}
              {upcoming.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="size-2 rounded-full bg-accent-indigo" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-xs font-medium">{p.content.slice(0, 50)}</p>
                    <p className="text-[10px] text-text-muted">
                      {p.scheduled_at ? format(new Date(p.scheduled_at), "MMM d, h:mm a") : ""}
                    </p>
                  </div>
                  <span className="rounded border border-accent-indigo/30 px-2 py-0.5 text-[9px] font-bold uppercase text-accent-indigo">
                    Ready
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}) {
  return (
    <div className="rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-text-muted sm:text-sm">{label}</p>
        <Icon className={"size-4 shrink-0 " + (accent ?? "text-text-muted")} />
      </div>
      <p className={"mt-1 text-3xl font-bold " + (accent ?? "")}>{value}</p>
    </div>
  );
}
