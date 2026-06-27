import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { deletePost, publishPostNow } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { Trash2, Send, Clock, ChevronDown, CalendarDays, Plus } from "lucide-react";
import { format, startOfWeek, addDays, isSameDay, isToday } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({ meta: [{ title: "Calendar — Postbird" }] }),
  component: CalendarPage,
});

function CalendarPage() {
  const qc = useQueryClient();
  const del = useServerFn(deletePost);
  const publish = useServerFn(publishPostNow);

  const { data: posts = [] } = useQuery({
    queryKey: ["posts"],
    queryFn: async () => {
      const { data } = await supabase
        .from("posts")
        .select("id,content,status,scheduled_at,published_at,hashtags,ai_generated")
        .order("scheduled_at", { ascending: true });
      return data ?? [];
    },
  });

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const weekCount = posts.filter(
    (p) => p.scheduled_at && days.some((d) => isSameDay(new Date(p.scheduled_at!), d)),
  ).length;

  // Mobile only: days are collapsible. Today starts open. (Desktop ignores this —
  // the grid always shows every day's body.)
  const [openDays, setOpenDays] = useState<Record<string, boolean>>({});
  const isOpen = (day: Date) => openDays[day.toDateString()] ?? isToday(day);
  const toggleDay = (day: Date) =>
    setOpenDays((s) => ({ ...s, [day.toDateString()]: !(s[day.toDateString()] ?? isToday(day)) }));

  const delMut = useMutation({
    mutationFn: (id: string) => del({ data: { id } }),
    onSuccess: () => {
      toast.success("Deleted");
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
  });

  const pubMut = useMutation({
    mutationFn: (id: string) => publish({ data: { id } }),
    onSuccess: () => {
      toast.success("Published");
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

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
          eyebrow="Calendar"
          icon={CalendarDays}
          title="Content Calendar"
          subtitle={`${format(weekStart, "MMM d")} – ${format(addDays(weekStart, 6), "MMM d")}`}
          actions={
            <Button
              asChild
              size="lg"
              className="pb-shimmer w-full shadow-lg shadow-accent-indigo/30 sm:w-auto"
            >
              <Link to="/create">
                <Plus className="size-4" /> New Schedule
              </Link>
            </Button>
          }
        />

        {/* Week grid — premium card matching the dashboard's Weekly Forecast. */}
        <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface">
          <div className="pb-border-glow" />
          <div className="relative flex items-center justify-between border-b border-border-subtle bg-white/[0.02] p-4 sm:px-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                <CalendarDays className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold leading-none">This Week</h2>
                <p className="mt-1 text-[11px] text-text-muted">
                  {weekCount} {weekCount === 1 ? "post" : "posts"} scheduled
                </p>
              </div>
            </div>
            <span className="rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-medium text-text-muted">
              {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")}
            </span>
          </div>

          <div className="relative grid grid-cols-1 divide-y divide-border-subtle md:grid-cols-7 md:divide-x md:divide-y-0">
            {days.map((day) => {
              const dayPosts = posts.filter(
                (p) => p.scheduled_at && isSameDay(new Date(p.scheduled_at), day),
              );
              const today = isToday(day);
              const open = isOpen(day);
              return (
                <div
                  key={day.toISOString()}
                  className={
                    "space-y-2 p-3 transition-colors hover:bg-white/[0.015] md:min-h-[420px] " +
                    (today ? "bg-accent-indigo/[0.04]" : "")
                  }
                >
                  {/* Header: a toggle button on mobile, static label on desktop. */}
                  <button
                    type="button"
                    onClick={() => toggleDay(day)}
                    className="group/day flex w-full items-center justify-between md:mb-3 md:cursor-default"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={
                          "flex size-7 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums " +
                          (today
                            ? "bg-accent-indigo text-white shadow-sm shadow-accent-indigo/40"
                            : "bg-white/[0.03] text-text-muted")
                        }
                      >
                        {format(day, "d")}
                      </span>
                      <span
                        className={
                          "text-[11px] font-bold uppercase tracking-wide md:text-[10px] " +
                          (today ? "text-accent-indigo" : "text-text-muted")
                        }
                      >
                        {format(day, "EEE")}
                        {today ? " · Today" : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 md:hidden">
                      {dayPosts.length > 0 && (
                        <span className="rounded-full bg-accent-indigo/15 px-1.5 py-0.5 text-[9px] font-semibold text-accent-indigo">
                          {dayPosts.length}
                        </span>
                      )}
                      <ChevronDown
                        className={
                          "size-4 text-text-muted transition-transform " + (open ? "rotate-180" : "")
                        }
                      />
                    </span>
                  </button>

                  {/* Body: collapsible on mobile, always shown on desktop. */}
                  <div className={"space-y-2 " + (open ? "block" : "hidden") + " md:block"}>
                    {dayPosts.map((p) => (
                      <div
                        key={p.id}
                        className="group/post rounded-lg border border-accent-indigo/20 bg-gradient-to-br from-accent-indigo/15 to-accent-indigo/5 p-2.5 text-[11px] leading-tight transition-colors hover:border-accent-indigo/40"
                      >
                        <div className="mb-1.5 flex items-center justify-between gap-2">
                          <span className="font-semibold tabular-nums text-accent-indigo">
                            {format(new Date(p.scheduled_at!), "h:mm a")}
                          </span>
                          <StatusBadge status={p.status} />
                        </div>
                        <p className="line-clamp-3 text-text-muted">{p.content}</p>
                        <div className="mt-2 flex gap-1 opacity-100 transition-opacity md:opacity-0 md:group-hover/post:opacity-100">
                          {p.status !== "published" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5 text-[10px]"
                              onClick={() => pubMut.mutate(p.id)}
                              disabled={pubMut.isPending}
                              title="Publish now"
                            >
                              <Send className="size-3" />
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 px-1.5 text-[10px] text-rose-400"
                            onClick={() => delMut.mutate(p.id)}
                            title="Delete"
                          >
                            <Trash2 className="size-3" />
                          </Button>
                        </div>
                      </div>
                    ))}
                    {dayPosts.length === 0 && (
                      <div className="rounded-lg border border-dashed border-border-subtle px-2 py-5 text-center">
                        <Clock className="mx-auto mb-1 size-4 text-text-muted/70" />
                        <p className="text-[10px] text-text-muted/70">No posts</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    scheduled: "border-accent-indigo/30 bg-accent-indigo/[0.06] text-accent-indigo",
    publishing: "border-amber-500/30 bg-amber-500/[0.06] text-amber-400",
    published: "border-emerald-500/30 bg-emerald-500/[0.06] text-emerald-400",
    failed: "border-rose-500/30 bg-rose-500/[0.06] text-rose-400",
    draft: "border-zinc-700 bg-white/[0.03] text-zinc-400",
  };
  return (
    <span
      className={
        "inline-flex items-center rounded-full border px-1.5 py-0.5 text-[8px] font-bold uppercase tracking-wide " +
        (map[status] ?? "")
      }
    >
      {status}
    </span>
  );
}
