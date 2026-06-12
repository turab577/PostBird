import { createFileRoute, useRouteContext, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { createLoop, deleteLoop, listLoops, updateLoop } from "@/lib/loops.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Repeat, Clock, Trash2, Sparkles, ListChecks, X, Lock } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

export const Route = createFileRoute("/_authenticated/loops")({
  head: () => ({ meta: [{ title: "Auto Loop — Postbird" }] }),
  component: LoopsPage,
});

const BROWSER_TZ =
  typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

type FreqUnit = "day" | "week" | "month";

function cadenceText(count: number, unit: string) {
  return `${count} ${count === 1 ? "post" : "posts"} per ${unit}`;
}

function LoopsPage() {
  const qc = useQueryClient();
  const listFn = useServerFn(listLoops);
  const createFn = useServerFn(createLoop);
  const updateFn = useServerFn(updateLoop);
  const deleteFn = useServerFn(deleteLoop);

  const [topics, setTopics] = useState<string[]>([]);
  const [topicInput, setTopicInput] = useState("");
  const [count, setCount] = useState(1);
  const [unit, setUnit] = useState<FreqUnit>("week");
  const [postTime, setPostTime] = useState("09:00");
  const [tone, setTone] = useState("professional");
  const [audience, setAudience] = useState("general");
  const [length, setLength] = useState("medium");

  function addTopic() {
    const t = topicInput.trim();
    if (!t) return;
    if (topics.some((x) => x.toLowerCase() === t.toLowerCase())) {
      setTopicInput("");
      return;
    }
    setTopics((prev) => [...prev, t]);
    setTopicInput("");
  }

  function removeTopic(i: number) {
    setTopics((prev) => prev.filter((_, idx) => idx !== i));
  }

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
  const isPro = !!sub && sub.plan !== "free";

  const loopsQuery = useQuery({
    queryKey: ["loops"],
    queryFn: () => listFn(),
    enabled: isPro,
  });

  const createMut = useMutation({
    mutationFn: () =>
      createFn({
        data: {
          topics,
          frequency_count: count,
          frequency_unit: unit,
          post_time: postTime,
          timezone: BROWSER_TZ,
          tone,
          audience,
          length,
        },
      }),
    onSuccess: () => {
      toast.success("Loop started. AI will post automatically.");
      qc.invalidateQueries({ queryKey: ["loops"] });
      setTopics([]);
      setTopicInput("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleMut = useMutation({
    mutationFn: (vars: { id: string; active: boolean }) =>
      updateFn({ data: { id: vars.id, active: vars.active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["loops"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Loop deleted");
      qc.invalidateQueries({ queryKey: ["loops"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canCreate = topics.length >= 1 && count >= 1 && !createMut.isPending;
  const loops = loopsQuery.data ?? [];

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8">
        <h1 className="flex items-center gap-2 text-3xl font-bold tracking-tight">
          <Repeat className="size-7 text-accent-indigo" />
          Auto Loop
        </h1>
        <p className="text-text-muted">
          Drop in your topics and a cadence. AI picks a fresh topic each time, writes the post, and
          publishes it automatically — no scheduling, no repeats.
        </p>
      </div>

      {!isPro && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-accent-indigo/30 bg-surface p-8 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-accent-indigo/10">
            <Lock className="size-7 text-accent-indigo" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Auto Loop is a Pro feature</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-text-muted">
              Hands-off automated posting from a topic pool is available on Pro. Upgrade to set it
              and forget it.
            </p>
          </div>
          <Button asChild className="shadow-lg shadow-accent-indigo/30">
            <Link to="/billing">
              <Sparkles className="size-4" /> Upgrade to Pro
            </Link>
          </Button>
        </div>
      )}

      {isPro && (
        <>
          {/* Create form */}
          <div className="mb-10 grid gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-text-muted">Topics</Label>
              <div className="mt-1 flex gap-2">
                <Input
                  placeholder="Type a topic, press Enter"
                  value={topicInput}
                  onChange={(e) => setTopicInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTopic();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={addTopic}
                  disabled={!topicInput.trim()}
                >
                  Add
                </Button>
              </div>

              {topics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {topics.map((t, i) => (
                    <span
                      key={`${t}-${i}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-canvas py-1 pl-3 pr-1.5 text-sm"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => removeTopic(i)}
                        className="grid size-5 place-items-center rounded-full text-text-muted hover:bg-white/10 hover:text-rose-400"
                        title="Remove topic"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs text-text-muted">
                {topics.length} topic{topics.length === 1 ? "" : "s"}. Each run AI picks distinct
                topics (no repeats) and posts them together.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="How many posts">
                <Input
                  type="number"
                  min={1}
                  max={30}
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
                />
              </Field>
              <Field label="Per">
                <Select value={unit} onValueChange={(v) => setUnit(v as FreqUnit)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="day">Day</SelectItem>
                    <SelectItem value="week">Week</SelectItem>
                    <SelectItem value="month">Month</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Post time">
                <Input type="time" value={postTime} onChange={(e) => setPostTime(e.target.value)} />
              </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <Field label="Tone">
                <Select value={tone} onValueChange={setTone}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="professional">Professional</SelectItem>
                    <SelectItem value="thought-leadership">Thought Leader</SelectItem>
                    <SelectItem value="educational">Educational</SelectItem>
                    <SelectItem value="friendly">Friendly</SelectItem>
                    <SelectItem value="corporate">Corporate</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Audience">
                <Select value={audience} onValueChange={setAudience}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="general">General</SelectItem>
                    <SelectItem value="developers">Developers</SelectItem>
                    <SelectItem value="recruiters">Recruiters</SelectItem>
                    <SelectItem value="founders">Founders</SelectItem>
                    <SelectItem value="marketers">Marketers</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Length">
                <Select value={length} onValueChange={setLength}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="short">Short</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="long">Long</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <p className="flex items-center gap-2 text-xs text-text-muted">
                <Clock className="size-3" />
                {cadenceText(count, unit)}, all at {postTime} ({BROWSER_TZ}). Then repeats next{" "}
                {unit}.
              </p>
              <Button
                onClick={() => createMut.mutate()}
                disabled={!canCreate}
                className="shadow-lg shadow-accent-indigo/30"
              >
                <Sparkles className="size-4" />
                {createMut.isPending ? "Starting..." : "Start loop"}
              </Button>
            </div>
          </div>

          {/* Active loops */}
          <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
            <ListChecks className="size-5 text-text-muted" />
            Your loops
          </h2>

          {loopsQuery.isLoading ? (
            <p className="text-sm text-text-muted">Loading…</p>
          ) : loops.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border-subtle p-6 text-center text-sm text-text-muted">
              No loops yet. Create one above and AI takes it from there.
            </p>
          ) : (
            <div className="space-y-3">
              {loops.map((loop) => (
                <div
                  key={loop.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary">
                        {cadenceText(loop.frequency_count, loop.frequency_unit)}
                      </Badge>
                      <Badge variant="outline">{loop.topics.length} topics</Badge>
                      <Badge variant="outline">{loop.tone.replace("-", " ")}</Badge>
                      {loop.active ? (
                        <Badge className="bg-emerald-500/15 text-emerald-400">Active</Badge>
                      ) : (
                        <Badge className="bg-zinc-500/15 text-zinc-400">Paused</Badge>
                      )}
                    </div>
                    <p className="mt-2 line-clamp-1 text-sm text-foreground/90">
                      {loop.topics.join(" · ")}
                    </p>
                    <p className="mt-1 text-xs text-text-muted">
                      At {loop.post_time} ({loop.timezone}) ·{" "}
                      {loop.active ? (
                        <>Next: {format(new Date(loop.next_run_at), "MMM d, h:mm a")}</>
                      ) : (
                        <>Paused</>
                      )}
                      {loop.last_topic ? <> · Last: “{loop.last_topic}”</> : null}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={loop.active}
                        onCheckedChange={(v) => toggleMut.mutate({ id: loop.id, active: v })}
                        disabled={toggleMut.isPending}
                      />
                      <span className="text-xs text-text-muted">{loop.active ? "On" : "Off"}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-rose-400"
                      onClick={() => deleteMut.mutate(loop.id)}
                      disabled={deleteMut.isPending}
                      title="Delete loop"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-[10px] uppercase tracking-wider text-text-muted">{label}</Label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
