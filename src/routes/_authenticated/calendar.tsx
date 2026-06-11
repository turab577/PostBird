import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { deletePost, publishPostNow } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { Trash2, Send, Clock } from "lucide-react";
import { format, startOfWeek, addDays, isSameDay } from "date-fns";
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
      toast.success("Published (demo)");
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Content Calendar</h1>
        <p className="text-text-muted">
          {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d")}
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface">
        <div className="grid min-w-[640px] grid-cols-7 divide-x divide-border-subtle">
          {days.map((day) => {
            const dayPosts = posts.filter((p) => p.scheduled_at && isSameDay(new Date(p.scheduled_at), day));
            return (
              <div key={day.toISOString()} className="min-h-[400px] space-y-2 p-3">
                <p className="mb-3 text-[10px] font-bold uppercase text-text-muted">
                  {format(day, "EEE d")}
                </p>
                {dayPosts.map((p) => (
                  <div key={p.id} className="rounded-md border border-border-subtle bg-canvas p-2 text-[11px]">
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
                          title="Publish now (demo)"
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
                  <div className="grid h-12 place-items-center rounded-md border border-dashed border-border-subtle/50 text-[10px] text-text-muted">
                    <Clock className="size-3" />
                  </div>
                )}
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
    <span className={"rounded border px-1 py-0.5 text-[8px] font-bold uppercase " + (map[status] ?? "")}>
      {status}
    </span>
  );
}
