import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Plus,
  Calendar as CalIcon,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowUpRight,
  TrendingUp,
} from "lucide-react";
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

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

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

  // Delivery rate across everything that has reached a terminal state.
  const terminal = counts.published + counts.failed;
  const deliveryRate = terminal === 0 ? null : Math.round((counts.published / terminal) * 100);

  const upcoming = posts.filter((p) => p.status === "scheduled" && p.scheduled_at).slice(0, 5);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekCount = posts.filter(
    (p) => p.scheduled_at && days.some((d) => isSameDay(new Date(p.scheduled_at!), d)),
  ).length;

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
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.03] px-3 py-1 text-[11px] font-medium uppercase tracking-widest text-text-muted">
              <span className="size-1.5 animate-pulse rounded-full bg-accent-emerald" />
              {format(new Date(), "EEEE, MMMM d")}
            </p>
            <h1 className="bg-gradient-to-br from-white to-white/55 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-4xl">
              {greeting()}.
            </h1>
            <p className="mt-1 text-sm text-text-muted sm:text-base">
              Here&apos;s how your content is performing this week.
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="pb-shimmer w-full shadow-lg shadow-accent-indigo/30 sm:w-auto"
          >
            <Link to="/create">
              <Plus className="size-4" /> New Schedule
            </Link>
          </Button>
        </div>

        {/* Stats */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:mb-8 sm:gap-5 md:grid-cols-4">
          <StatCard
            label="Scheduled"
            value={counts.scheduled}
            icon={CalIcon}
            tint="indigo"
            hint="queued to post"
          />
          <StatCard
            label="Published"
            value={counts.published}
            icon={CheckCircle2}
            tint="emerald"
            hint={deliveryRate !== null ? `${deliveryRate}% delivery rate` : "live on LinkedIn"}
          />
          <StatCard
            label="Failed"
            value={counts.failed}
            icon={AlertCircle}
            tint="rose"
            hint="needs attention"
          />
          <StatCard
            label="AI-Generated"
            value={counts.ai}
            icon={Sparkles}
            tint="emerald"
            hint="crafted with AI"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-6">
          {/* Weekly forecast */}
          <div className="order-2 lg:order-1 lg:col-span-8">
            <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface">
              <div className="pb-border-glow" />
              <div className="flex items-center justify-between border-b border-border-subtle bg-white/[0.02] p-4 sm:px-5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                    <TrendingUp className="size-4" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold leading-none">Weekly Forecast</h2>
                    <p className="mt-1 text-[11px] text-text-muted">
                      {weekCount} {weekCount === 1 ? "post" : "posts"} this week
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-text-muted">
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
                          "space-y-2 border-r border-border-subtle p-3 transition-colors last:border-r-0 hover:bg-white/[0.015] " +
                          (today ? "bg-accent-indigo/[0.04]" : "")
                        }
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <p
                            className={
                              "text-[10px] font-bold uppercase tracking-wide " +
                              (today ? "text-accent-indigo" : "text-text-muted")
                            }
                          >
                            {format(day, "EEE")}
                          </p>
                          <span
                            className={
                              "flex size-5 items-center justify-center rounded-full text-[10px] font-bold " +
                              (today
                                ? "bg-accent-indigo text-white"
                                : "text-text-muted")
                            }
                          >
                            {format(day, "d")}
                          </span>
                        </div>
                        {dayPosts.map((p) => (
                          <div
                            key={p.id}
                            className="group/post cursor-default rounded-lg border border-accent-indigo/20 bg-gradient-to-br from-accent-indigo/15 to-accent-indigo/5 p-2 text-[11px] leading-tight transition-colors hover:border-accent-indigo/40"
                          >
                            <span className="font-semibold text-accent-indigo">
                              {format(new Date(p.scheduled_at!), "h:mm a")}
                            </span>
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

          {/* Right rail */}
          <div className="order-1 space-y-5 lg:order-2 lg:col-span-4">
            {/* AI card */}
            <div className="group relative overflow-hidden rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/15 via-zinc-900 to-zinc-900 p-6">
              <div
                aria-hidden
                className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-accent-indigo/25 blur-3xl transition-opacity duration-500 group-hover:opacity-80"
              />
              <div className="relative">
                <span className="mb-4 inline-flex size-10 items-center justify-center rounded-xl bg-accent-indigo/20 text-accent-indigo ring-1 ring-inset ring-accent-indigo/30">
                  <Sparkles className="size-5" />
                </span>
                <h3 className="mb-1.5 text-lg font-bold">Create with AI</h3>
                <p className="mb-5 text-sm leading-relaxed text-text-muted">
                  Drop in a topic and ship a polished, on-brand post in seconds.
                </p>
                <Button asChild className="pb-shimmer w-full">
                  <Link to="/create">
                    <Sparkles className="size-4" /> Generate a post
                  </Link>
                </Button>
              </div>
            </div>

            {/* Upcoming queue */}
            <div className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-widest text-text-muted">
                  Upcoming Queue
                </h3>
                {upcoming.length > 0 && (
                  <Link
                    to="/calendar"
                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-accent-indigo transition-opacity hover:opacity-80"
                  >
                    View all <ArrowUpRight className="size-3" />
                  </Link>
                )}
              </div>
              <div className="space-y-1">
                {upcoming.length === 0 && (
                  <div className="rounded-xl border border-dashed border-border-subtle px-4 py-8 text-center">
                    <CalIcon className="mx-auto mb-2 size-5 text-text-muted" />
                    <p className="text-sm text-text-muted">
                      Nothing scheduled yet.
                    </p>
                    <Link
                      to="/create"
                      className="mt-1 inline-block text-sm font-medium text-accent-indigo hover:opacity-80"
                    >
                      Create your first post →
                    </Link>
                  </div>
                )}
                {upcoming.map((p) => (
                  <div
                    key={p.id}
                    className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.03]"
                  >
                    <div className="relative flex size-2 shrink-0">
                      <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-indigo/60" />
                      <span className="relative inline-flex size-2 rounded-full bg-accent-indigo" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{p.content.slice(0, 50)}</p>
                      <p className="text-[10px] text-text-muted">
                        {p.scheduled_at ? format(new Date(p.scheduled_at), "MMM d, h:mm a") : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full border border-accent-indigo/30 bg-accent-indigo/5 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-accent-indigo">
                      Ready
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const TINTS = {
  indigo: {
    icon: "text-accent-indigo",
    chip: "bg-accent-indigo/10 ring-accent-indigo/20",
    value: "",
  },
  emerald: {
    icon: "text-accent-emerald",
    chip: "bg-accent-emerald/10 ring-accent-emerald/20",
    value: "",
  },
  rose: {
    icon: "text-accent-rose",
    chip: "bg-accent-rose/10 ring-accent-rose/20",
    value: "",
  },
} as const;

function StatCard({
  label,
  value,
  icon: Icon,
  tint,
  hint,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  tint: keyof typeof TINTS;
  hint?: string;
}) {
  const t = TINTS[tint];
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4 transition-colors hover:border-white/15 sm:p-5">
      <div className="pb-border-glow" />
      <div className="relative">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-xs font-medium text-text-muted">{label}</p>
          <span
            className={
              "flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset transition-transform group-hover:scale-110 " +
              t.chip
            }
          >
            <Icon className={"size-4 " + t.icon} />
          </span>
        </div>
        <p className="mt-3 text-3xl font-bold tabular-nums tracking-tight sm:text-4xl">{value}</p>
        {hint && <p className="mt-1 truncate text-[11px] text-text-muted">{hint}</p>}
      </div>
    </div>
  );
}
