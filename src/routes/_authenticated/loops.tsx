import { createFileRoute, useRouteContext, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { createLoop, deleteLoop, listLoops, previewLoop, updateLoop } from "@/lib/loops.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Repeat,
  Clock,
  Trash2,
  Sparkles,
  ListChecks,
  X,
  Lock,
  Hash,
  CalendarClock,
  Wand2,
  Tags,
  Copy,
  Linkedin,
  Image as ImageIcon,
} from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import { PageHeader } from "@/components/page-header";
import { useConfirm } from "@/components/confirm-modal";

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
  const confirm = useConfirm();
  const listFn = useServerFn(listLoops);
  const createFn = useServerFn(createLoop);
  const updateFn = useServerFn(updateLoop);
  const deleteFn = useServerFn(deleteLoop);
  const previewFn = useServerFn(previewLoop);

  const [topics, setTopics] = useState<string[]>([]);
  const [topicInput, setTopicInput] = useState("");
  const [count, setCount] = useState(1);
  const [unit, setUnit] = useState<FreqUnit>("week");
  const [postTime, setPostTime] = useState("09:00");
  const [tone, setTone] = useState("professional");
  const [audience, setAudience] = useState("general");
  const [length, setLength] = useState("medium");
  const [autoImage, setAutoImage] = useState(false);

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

  // Connected LinkedIn identities. Pro users can have several; when more than one
  // is connected we let them choose which account this loop publishes from.
  const { data: accounts } = useQuery({
    queryKey: ["linkedin-accounts", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("social_accounts")
        .select("id,display_name,avatar_url,is_stub,platform_user_id")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .order("connected_at", { ascending: false });
      return data ?? [];
    },
  });
  const realAccounts = (accounts ?? []).filter((a) => !a.is_stub);

  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  useEffect(() => {
    const reals = (accounts ?? []).filter((a) => !a.is_stub);
    if (reals.length === 0) {
      setSelectedAccountId(null);
      return;
    }
    setSelectedAccountId((prev) => (prev && reals.some((a) => a.id === prev) ? prev : reals[0].id));
  }, [accounts]);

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
          auto_image: autoImage,
          social_account_id: selectedAccountId,
        },
      }),
    onSuccess: () => {
      toast.success("Loop started. AI will post automatically.");
      qc.invalidateQueries({ queryKey: ["loops"] });
      setTopics([]);
      setTopicInput("");
      setAutoImage(false);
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

  function confirmDeleteLoop(id: string) {
    void confirm({
      title: "Delete this loop?",
      description: "It stops publishing immediately and can't be recovered.",
      confirmLabel: "Delete loop",
      tone: "danger",
      icon: Trash2,
      onConfirm: () => deleteMut.mutateAsync(id),
    });
  }

  // Preview lets any user (Free included) see the AI drafts this loop would write,
  // before committing to activation. It's the free "aha" that drives upgrades.
  const [preview, setPreview] = useState<{ topic: string; content: string; hashtags: string[] }[]>(
    [],
  );
  const previewMut = useMutation({
    mutationFn: () => previewFn({ data: { topics, tone, audience, length } }),
    onSuccess: (r) => {
      setPreview(r.posts);
      if (r.posts.length === 0) {
        toast.error("Couldn't generate a preview. Try again in a moment.");
      } else if (r.generated < Math.min(r.requested, 3)) {
        toast.message(
          `Previewed ${r.generated} post${r.generated === 1 ? "" : "s"} (daily limit).`,
        );
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function copyDraft(p: { content: string; hashtags: string[] }) {
    const text = p.hashtags.length ? `${p.content}\n\n${p.hashtags.join(" ")}` : p.content;
    navigator.clipboard?.writeText(text).then(
      () => toast.success("Draft copied"),
      () => toast.error("Couldn't copy"),
    );
  }

  const canCreate = topics.length >= 1 && count >= 1 && !createMut.isPending;
  const canPreview = topics.length >= 1 && !previewMut.isPending;
  const loops = loopsQuery.data ?? [];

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
          eyebrow="Automation"
          icon={Repeat}
          title="Auto Loop"
          subtitle="Drop in your topics and a cadence. AI picks a fresh topic each time, writes the post, and publishes it automatically — no scheduling, no repeats."
        />

        {/* Create form — everyone can build & preview; only Pro can activate. */}
        <div className="group relative mb-10 overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
          <div className="pb-border-glow" />
          <div className="relative grid gap-5">
            <div className="flex items-center gap-2.5 border-b border-border-subtle pb-4">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                <Wand2 className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold leading-none">New automation</h2>
                <p className="mt-1 text-[11px] text-text-muted">
                  Set topics and cadence, then let AI run it.
                </p>
              </div>
            </div>

            {!isPro && (
              <div className="flex items-start gap-2.5 rounded-xl border border-accent-indigo/20 bg-accent-indigo/[0.05] p-3 text-xs text-text-muted">
                <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-indigo" />
                <span>
                  <span className="font-semibold text-foreground">Preview is free.</span> Generate
                  sample posts from your topics to see Auto Loop in action. Activating hands-off,
                  automated publishing is a{" "}
                  <span className="font-semibold text-accent-indigo">Pro</span> feature.
                </span>
              </div>
            )}

            {/* Account picker — only when more than one LinkedIn account is connected. */}
            {realAccounts.length > 1 && (
              <div>
                <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  <Linkedin className="size-3" /> Publishing from
                </Label>
                <div className="mt-2">
                  <Select
                    value={selectedAccountId ?? undefined}
                    onValueChange={(v) => setSelectedAccountId(v)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select an account" />
                    </SelectTrigger>
                    <SelectContent>
                      {realAccounts.map((a) => (
                        <SelectItem key={a.id} value={a.id}>
                          {a.display_name ?? a.platform_user_id ?? "LinkedIn account"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <p className="mt-2 text-xs text-text-muted">
                  Choose which connected account this loop posts from.
                </p>
              </div>
            )}

            <div>
              <Label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                <Hash className="size-3" /> Topics
              </Label>
              <div className="mt-2 flex gap-2">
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
                      className="inline-flex items-center gap-1.5 rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.06] py-1 pl-3 pr-1.5 text-sm text-accent-indigo transition-colors"
                    >
                      {t}
                      <button
                        type="button"
                        onClick={() => removeTopic(i)}
                        className="grid size-5 place-items-center rounded-full text-accent-indigo/70 transition-colors hover:bg-white/10 hover:text-rose-400"
                        title="Remove topic"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <p className="mt-2 text-xs text-text-muted">
                <span className="font-semibold tabular-nums text-foreground/80">
                  {topics.length}
                </span>{" "}
                topic{topics.length === 1 ? "" : "s"}. Each run AI picks distinct topics (no
                repeats) and posts them together.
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

            <label className="flex items-start gap-3 rounded-lg border border-dashed border-accent-indigo/30 bg-accent-indigo/5 p-3">
              <Switch checked={autoImage} onCheckedChange={setAutoImage} className="mt-0.5" />
              <span className="text-sm">
                <span className="flex items-center gap-1.5 font-medium">
                  <ImageIcon className="size-3.5 text-accent-indigo" />
                  Generate an image for each post
                </span>
                <span className="block text-xs text-text-muted">
                  AI creates a matching image (free) and attaches it every time this loop publishes.
                </span>
              </span>
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
              <p className="flex items-center gap-2 text-xs text-text-muted">
                <span className="flex size-6 items-center justify-center rounded-md bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                  <Clock className="size-3" />
                </span>
                {cadenceText(count, unit)}, all at {postTime} ({BROWSER_TZ}). Then repeats next{" "}
                {unit}.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => previewMut.mutate()}
                  disabled={!canPreview}
                >
                  <Wand2 className="size-4" />
                  {previewMut.isPending ? "Generating…" : "Preview posts"}
                </Button>
                {isPro ? (
                  <Button
                    onClick={() => createMut.mutate()}
                    disabled={!canCreate}
                    className="pb-shimmer shadow-lg shadow-accent-indigo/30"
                  >
                    <Sparkles className="size-4" />
                    {createMut.isPending ? "Starting..." : "Start loop"}
                  </Button>
                ) : (
                  <Button asChild className="pb-shimmer shadow-lg shadow-accent-indigo/30">
                    <Link to="/billing">
                      <Lock className="size-4" /> Upgrade to activate
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Preview results — the free "aha": AI drafts this loop would write. */}
        {preview.length > 0 && (
          <div className="mb-10">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                <Sparkles className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold leading-none">Preview</h2>
                <p className="mt-1 text-[11px] text-text-muted">
                  Sample posts AI wrote from your topics — a taste of what this loop would publish.
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {preview.map((p, i) => (
                <div
                  key={`${p.topic}-${i}`}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4"
                >
                  <div className="pb-border-glow" />
                  <div className="relative flex flex-1 flex-col">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.06] px-2.5 py-1 text-[11px] font-semibold text-accent-indigo">
                        <Hash className="size-3 shrink-0" />
                        <span className="truncate">{p.topic}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyDraft(p)}
                        className="grid size-7 shrink-0 place-items-center rounded-lg text-text-muted transition-colors hover:bg-white/5 hover:text-foreground"
                        title="Copy draft"
                      >
                        <Copy className="size-3.5" />
                      </button>
                    </div>
                    <p className="flex-1 whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                      {p.content}
                    </p>
                    {p.hashtags.length > 0 && (
                      <p className="mt-3 text-xs font-medium text-accent-indigo/80">
                        {p.hashtags.join(" ")}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {!isPro && (
              <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/15 via-surface to-surface p-5 text-center sm:flex-row sm:justify-between sm:text-left">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-indigo/20 text-accent-indigo ring-1 ring-inset ring-accent-indigo/30">
                    <Repeat className="size-5" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold">Love these? Put them on autopilot.</p>
                    <p className="text-xs text-text-muted">
                      Pro publishes fresh posts like these automatically on your cadence — no manual
                      scheduling.
                    </p>
                  </div>
                </div>
                <Button asChild className="pb-shimmer shrink-0 shadow-lg shadow-accent-indigo/30">
                  <Link to="/billing">
                    <Sparkles className="size-4" /> Upgrade to Pro
                  </Link>
                </Button>
              </div>
            )}
          </div>
        )}

        {/* Active loops — Pro only. */}
        {isPro && (
          <>
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                <ListChecks className="size-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold leading-none">Your loops</h2>
                <p className="mt-1 text-[11px] text-text-muted">
                  {loops.length} {loops.length === 1 ? "automation" : "automations"} running
                </p>
              </div>
            </div>

            {loopsQuery.isLoading ? (
              <p className="text-sm text-text-muted">Loading…</p>
            ) : loops.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-subtle px-4 py-12 text-center">
                <Repeat className="mx-auto mb-2 size-6 text-text-muted" />
                <p className="text-sm text-text-muted">
                  No loops yet. Create one above and AI takes it from there.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {loops.map((loop) => (
                  <div
                    key={loop.id}
                    className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-4 transition-colors hover:border-white/15 sm:p-5"
                  >
                    <div className="pb-border-glow" />
                    <div className="relative flex flex-wrap items-center justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-indigo/30 bg-accent-indigo/[0.06] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-indigo">
                            <Repeat className="size-3" />
                            {cadenceText(loop.frequency_count, loop.frequency_unit)}
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                            <Tags className="size-3" />
                            {loop.topics.length} topics
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                            {loop.tone.replace("-", " ")}
                          </span>
                          {loop.active ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-emerald/30 bg-accent-emerald/[0.08] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-accent-emerald">
                              <span className="relative flex size-2">
                                <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-emerald/60" />
                                <span className="relative inline-flex size-2 rounded-full bg-accent-emerald" />
                              </span>
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.02] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                              <span className="size-2 rounded-full bg-zinc-500" />
                              Paused
                            </span>
                          )}
                        </div>
                        <p className="mt-2.5 line-clamp-1 text-sm text-foreground/90">
                          {loop.topics.join(" · ")}
                        </p>
                        <p className="mt-1.5 flex items-center gap-1.5 text-xs text-text-muted">
                          <CalendarClock className="size-3.5 shrink-0 text-accent-indigo/70" />
                          <span>
                            At {loop.post_time} ({loop.timezone}) ·{" "}
                            {loop.active ? (
                              <>Next: {format(new Date(loop.next_run_at), "MMM d, h:mm a")}</>
                            ) : (
                              <>Paused</>
                            )}
                            {loop.last_topic ? <> · Last: “{loop.last_topic}”</> : null}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-white/[0.02] px-3 py-1.5">
                          <Switch
                            checked={loop.active}
                            onCheckedChange={(v) => toggleMut.mutate({ id: loop.id, active: v })}
                            disabled={toggleMut.isPending}
                          />
                          <span className="text-xs font-medium text-text-muted">
                            {loop.active ? "On" : "Off"}
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-rose-400 transition-colors hover:bg-rose-500/10"
                          onClick={() => confirmDeleteLoop(loop.id)}
                          disabled={deleteMut.isPending}
                          title="Delete loop"
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label className="text-[11px] font-bold uppercase tracking-widest text-text-muted">
        {label}
      </Label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}
