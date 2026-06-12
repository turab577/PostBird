import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { deletePost, publishPostNow } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { Trash2, Send, Clock, ChevronDown } from "lucide-react";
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
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-6 sm:mb-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Content Calendar</h1>
        <p className="text-sm text-text-muted sm:text-base">
          {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")}
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface">
        <div className="grid grid-cols-1 divide-y divide-border-subtle md:grid-cols-7 md:divide-x md:divide-y-0">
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
                  "space-y-2 p-3 md:min-h-[400px] " + (today ? "bg-accent-indigo/[0.04]" : "")
                }
              >
                {/* Header: a toggle button on mobile, static label on desktop. */}
                <button
                  type="button"
                  onClick={() => toggleDay(day)}
                  className={
                    "flex w-full items-center justify-between text-[11px] font-bold uppercase md:mb-3 md:cursor-default md:text-[10px] " +
                    (today ? "text-accent-indigo" : "text-text-muted")
                  }
                >
                  <span>
                    {format(day, "EEE d")}
                    {today ? " · Today" : ""}
                  </span>
                  <span className="flex items-center gap-1.5 md:hidden">
                    {dayPosts.length > 0 && (
                      <span className="rounded-full bg-accent-indigo/15 px-1.5 py-0.5 text-[9px] text-accent-indigo">
                        {dayPosts.length}
                      </span>
                    )}
                    <ChevronDown
                      className={"size-4 transition-transform " + (open ? "rotate-180" : "")}
                    />
                  </span>
                </button>

                {/* Body: collapsible on mobile, always shown on desktop. */}
                <div className={"space-y-2 " + (open ? "block" : "hidden") + " md:block"}>
                  {dayPosts.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-md border border-border-subtle bg-canvas p-2 text-[11px]"
                    >
                      <div className="mb-1 flex items-center justify-between">
                        <span className="font-mono text-[10px] text-accent-indigo">
                          {format(new Date(p.scheduled_at!), "h:mm a")}
                        </span>
                        <StatusBadge status={p.status} />
                      </div>
                      <p className="line-clamp-3 text-text-muted">{p.content}</p>
                      <div className="mt-2 flex gap-1">
                        {p.status !== "published" && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-6 px-1 text-[10px]"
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
                          className="h-6 px-1 text-[10px] text-rose-400"
                          onClick={() => delMut.mutate(p.id)}
                          title="Delete"
                        >
                          <Trash2 className="size-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                  {dayPosts.length === 0 && (
                    <p className="flex items-center gap-1.5 px-1 py-1 text-[10px] text-text-muted/70">
                      <Clock className="size-3" /> No posts
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    scheduled: "border-accent-indigo/30 text-accent-indigo",
    publishing: "border-amber-500/30 text-amber-400",
    published: "border-emerald-500/30 text-emerald-400",
    failed: "border-rose-500/30 text-rose-400",
    draft: "border-zinc-700 text-zinc-400",
  };
  return (
    <span
      className={"rounded border px-1 py-0.5 text-[8px] font-bold uppercase " + (map[status] ?? "")}
    >
      {status}
    </span>
  );
}
