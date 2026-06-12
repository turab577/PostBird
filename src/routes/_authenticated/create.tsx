import { createFileRoute, useRouteContext, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { generatePost } from "@/lib/ai.functions";
import { createPost, updatePost, publishPostNow } from "@/lib/posts.functions";
import { MediaUploader, type MediaAsset } from "@/components/media-uploader";
import { LinkedInPreview } from "@/components/linkedin-preview";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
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
import { cn } from "@/lib/utils";
import { Sparkles, PenLine, Send, CalendarClock, FileEdit, Loader2, X, Plus } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({ meta: [{ title: "Create Post — Postbird" }] }),
  validateSearch: (s: Record<string, unknown>): { draft?: string } => ({
    draft: typeof s.draft === "string" ? s.draft : undefined,
  }),
  component: CreatePage,
});

type Tone = "professional" | "thought-leadership" | "educational" | "friendly" | "corporate";
type Length = "short" | "medium" | "long";
type Audience = "developers" | "recruiters" | "founders" | "marketers" | "general";
type SchedMode = "now" | "schedule" | "draft";

function toLocalInput(d: Date) {
  const off = d.getTime() - d.getTimezoneOffset() * 60000;
  return new Date(off).toISOString().slice(0, 16);
}

function classifyUrl(url: string): MediaAsset["kind"] {
  const clean = url.split("?")[0].toLowerCase();
  if (/\.(pdf|docx?|pptx?)$/.test(clean)) return "document";
  if (/\.(mp4|mov|webm|m4v)$/.test(clean)) return "video";
  return "image";
}

function fileNameFromUrl(url: string) {
  try {
    return decodeURIComponent(url.split("?")[0].split("/").pop() || "file");
  } catch {
    return "file";
  }
}

function CreatePage() {
  const qc = useQueryClient();
  const { user } = useRouteContext({ from: "/_authenticated" });
  const navigate = useNavigate();
  const generate = useServerFn(generatePost);
  const create = useServerFn(createPost);
  const update = useServerFn(updatePost);
  const publishNow = useServerFn(publishPostNow);

  const { draft: draftId } = Route.useSearch();
  const [editingId, setEditingId] = useState<string | null>(null);

  const { data: profile } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name,headline,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      return data;
    },
  });

  const { data: draftData } = useQuery({
    queryKey: ["draft", draftId],
    enabled: !!draftId,
    queryFn: async () => {
      const { data } = await supabase
        .from("posts")
        .select("content,hashtags,media_urls,ai_generated")
        .eq("id", draftId!)
        .eq("user_id", user.id)
        .maybeSingle();
      return data;
    },
  });
  // Real LinkedIn identity (name + profile picture) captured at OAuth — this is
  // what actually shows on the published post, so prefer it in the preview.
  const { data: linkedin } = useQuery({
    queryKey: ["linkedin-preview-account", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("social_accounts")
        .select("display_name,avatar_url,is_stub")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .maybeSingle();
      return data;
    },
  });
  const li = linkedin && !linkedin.is_stub ? linkedin : null;

  const oauthAvatar =
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;
  const authorName = li?.display_name ?? profile?.full_name ?? user.email ?? "You";
  const authorAvatar = li?.avatar_url ?? profile?.avatar_url ?? oauthAvatar;

  // compose state
  const [assist, setAssist] = useState<"write" | "ai">("write");
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<Tone>("professional");
  const [length, setLength] = useState<Length>("medium");
  const [audience, setAudience] = useState<Audience>("general");
  const [content, setContent] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [media, setMedia] = useState<MediaAsset[]>([]);
  const [aiUsed, setAiUsed] = useState(false);

  // schedule state
  const [schedMode, setSchedMode] = useState<SchedMode>("schedule");
  const [scheduledAt, setScheduledAt] = useState("");
  const [autoWrite, setAutoWrite] = useState(false);

  // Load a draft into the composer when arriving via /create?draft=<id>.
  const loadedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!draftId) {
      loadedRef.current = null;
      setEditingId(null);
      return;
    }
    if (!draftData || loadedRef.current === draftId) return;
    loadedRef.current = draftId;
    setEditingId(draftId);
    setContent(draftData.content ?? "");
    setHashtags((draftData.hashtags ?? []) as string[]);
    setMedia(
      ((draftData.media_urls ?? []) as string[]).map((u) => ({
        url: u,
        kind: classifyUrl(u),
        name: fileNameFromUrl(u),
      })),
    );
    setSchedMode("draft");
    setAutoWrite(false);
    setAiUsed(!!draftData.ai_generated);
  }, [draftId, draftData]);

  const hasBody = content.trim().length > 0 || media.length > 0;

  function addTag(raw: string) {
    const cleaned = raw.trim().replace(/^#+/, "").replace(/\s+/g, "");
    if (!cleaned) return;
    if (cleaned.length > 60) {
      toast.error("Tag too long (max 60 chars).");
      return;
    }
    if (hashtags.length >= 20) {
      toast.error("Up to 20 hashtags.");
      return;
    }
    const norm = (t: string) => (t.startsWith("#") ? t : `#${t}`).toLowerCase();
    const tag = `#${cleaned}`;
    setHashtags((t) => (t.some((x) => norm(x) === norm(tag)) ? t : [...t, tag]));
    setTagInput("");
  }

  const generateMut = useMutation({
    mutationFn: () => generate({ data: { topic, tone, length, audience } }),
    onSuccess: (res) => {
      setContent(res.content);
      setHashtags(res.hashtags);
      setAiUsed(true);
      setAutoWrite(false);
      toast.success("Draft generated — edit it however you like");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function reset() {
    setContent("");
    setHashtags([]);
    setMedia([]);
    setTopic("");
    setScheduledAt("");
    setAutoWrite(false);
    setAiUsed(false);
  }

  const submitMut = useMutation({
    mutationFn: async () => {
      const iso = scheduledAt ? new Date(scheduledAt).toISOString() : null;
      const media_urls = media.map((m) => m.url);

      // Editing an existing draft → update in place (no duplicate).
      if (editingId) {
        if (schedMode === "schedule" && !iso) throw new Error("Pick a date and time to schedule.");
        await update({
          data: {
            id: editingId,
            content,
            hashtags,
            media_urls,
            status: schedMode === "schedule" ? "scheduled" : "draft",
            scheduled_at: schedMode === "schedule" ? iso : null,
          },
        });
        if (schedMode === "now") await publishNow({ data: { id: editingId } });
        return schedMode === "now"
          ? ("now" as const)
          : schedMode === "schedule"
            ? ("scheduled" as const)
            : ("draft" as const);
      }

      if (schedMode === "draft") {
        await create({
          data: {
            content,
            hashtags,
            media_urls,
            status: "draft",
            scheduled_at: null,
            ai_generated: aiUsed,
          },
        });
        return "draft" as const;
      }

      if (schedMode === "schedule") {
        if (!iso) throw new Error("Pick a date and time to schedule.");
        if (autoWrite && !content.trim()) {
          await create({
            data: {
              content: "",
              hashtags: [],
              media_urls,
              status: "scheduled",
              scheduled_at: iso,
              ai_generated: true,
              auto_topic: topic,
              auto_tone: tone,
              auto_audience: audience,
              auto_length: length,
            },
          });
          return "auto" as const;
        }
        await create({
          data: {
            content,
            hashtags,
            media_urls,
            status: "scheduled",
            scheduled_at: iso,
            ai_generated: aiUsed,
          },
        });
        return "scheduled" as const;
      }

      // now: create a draft then publish it immediately
      const post = await create({
        data: {
          content,
          hashtags,
          media_urls,
          status: "draft",
          scheduled_at: null,
          ai_generated: aiUsed,
        },
      });
      await publishNow({ data: { id: post.id } });
      return "now" as const;
    },
    onSuccess: (kind) => {
      toast.success(
        kind === "draft"
          ? "Draft saved"
          : kind === "now"
            ? "Published to LinkedIn 🎉"
            : kind === "auto"
              ? "Scheduled — AI will write & publish at your time"
              : "Post scheduled",
      );
      qc.invalidateQueries({ queryKey: ["posts"] });
      qc.invalidateQueries({ queryKey: ["drafts"] });
      if (editingId) {
        navigate({ to: "/drafts" });
      } else {
        reset();
      }
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const canSubmit =
    !submitMut.isPending &&
    (schedMode === "draft"
      ? hasBody || (autoWrite && topic.trim().length > 1)
      : schedMode === "now"
        ? hasBody
        : autoWrite
          ? topic.trim().length > 1 && !!scheduledAt
          : hasBody && !!scheduledAt);

  const cta =
    schedMode === "now"
      ? { icon: Send, label: "Publish to LinkedIn now" }
      : schedMode === "draft"
        ? { icon: FileEdit, label: editingId ? "Update draft" : "Save as draft" }
        : {
            icon: CalendarClock,
            label: autoWrite ? "Schedule (AI writes at post time)" : "Schedule post",
          };

  const presets: Array<{ label: string; date: Date }> = (() => {
    const t = new Date();
    const tmrw = new Date(t);
    tmrw.setDate(t.getDate() + 1);
    tmrw.setHours(9, 0, 0, 0);
    const nextWeek = new Date(t);
    nextWeek.setDate(t.getDate() + 7);
    nextWeek.setHours(9, 0, 0, 0);
    const nextMonth = new Date(t);
    nextMonth.setMonth(t.getMonth() + 1);
    nextMonth.setHours(9, 0, 0, 0);
    return [
      { label: "Tomorrow 9 AM", date: tmrw },
      { label: "Next week", date: nextWeek },
      { label: "Next month", date: nextMonth },
    ];
  })();

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight">
          {editingId ? "Edit draft" : "Create post"}
        </h1>
        <p className="text-text-muted">
          Write or generate, add media, then post now or schedule it.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        {/* ---------- composer column ---------- */}
        <div className="space-y-5">
          {/* assist toggle */}
          <Segmented
            value={assist}
            onChange={(v) => setAssist(v as typeof assist)}
            options={[
              { value: "write", label: "Write myself", icon: PenLine },
              { value: "ai", label: "AI generate", icon: Sparkles },
            ]}
          />

          {assist === "ai" && (
            <Card>
              <div className="space-y-2">
                <Label>What should this post be about?</Label>
                <Textarea
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="How AI is reshaping B2B sales workflows…"
                  className="min-h-[80px] bg-black/30"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Tone">
                  <Select value={tone} onValueChange={(v) => setTone(v as Tone)}>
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
                <Field label="Length">
                  <Select value={length} onValueChange={(v) => setLength(v as Length)}>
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
                <Field label="Audience">
                  <Select value={audience} onValueChange={(v) => setAudience(v as Audience)}>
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
              </div>
              <Button
                onClick={() => generateMut.mutate()}
                disabled={topic.trim().length < 2 || generateMut.isPending}
                className="w-full"
              >
                {generateMut.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {generateMut.isPending ? "Generating…" : content ? "Regenerate" : "Generate post"}
              </Button>
            </Card>
          )}

          {/* content editor */}
          <Card>
            <div className="flex items-center justify-between">
              <Label>Post content</Label>
              <span
                className={cn(
                  "text-xs",
                  content.length > 3000 ? "text-accent-rose" : "text-text-muted",
                )}
              >
                {content.length} / 3000
              </span>
            </div>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share an insight, a story, a lesson…"
              className="min-h-[200px] text-[15px] leading-relaxed"
              maxLength={3000}
            />
            <div className="space-y-2">
              {hashtags.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {hashtags.map((h) => (
                    <span
                      key={h}
                      className="inline-flex items-center gap-1 rounded-full bg-accent-indigo/15 px-2.5 py-0.5 text-xs font-medium text-accent-indigo"
                    >
                      {h.startsWith("#") ? h : `#${h}`}
                      <button
                        type="button"
                        onClick={() => setHashtags((t) => t.filter((x) => x !== h))}
                        aria-label="Remove tag"
                      >
                        <X className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      addTag(tagInput);
                    } else if (e.key === "Backspace" && !tagInput && hashtags.length) {
                      setHashtags((t) => t.slice(0, -1));
                    }
                  }}
                  placeholder="Add a hashtag…"
                  className="h-8 text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-8 shrink-0"
                  onClick={() => addTag(tagInput)}
                  disabled={!tagInput.trim() || hashtags.length >= 20}
                >
                  <Plus className="size-3.5" /> Add
                </Button>
              </div>
            </div>
          </Card>

          {/* media */}
          <Card>
            <Label>
              Media <span className="font-normal text-text-muted">· optional</span>
            </Label>
            <MediaUploader
              userId={user.id}
              value={media}
              onChange={setMedia}
              disabled={submitMut.isPending}
            />
          </Card>

          {/* schedule */}
          <Card>
            <Label>When to post</Label>
            <Segmented
              value={schedMode}
              onChange={(v) => setSchedMode(v as SchedMode)}
              options={[
                { value: "now", label: "Post now", icon: Send },
                { value: "schedule", label: "Schedule", icon: CalendarClock },
                { value: "draft", label: "Draft", icon: FileEdit },
              ]}
            />

            {schedMode === "schedule" && (
              <div className="space-y-3">
                <Input
                  type="datetime-local"
                  value={scheduledAt}
                  min={toLocalInput(new Date())}
                  onChange={(e) => setScheduledAt(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {presets.map((p) => (
                    <button
                      key={p.label}
                      onClick={() => setScheduledAt(toLocalInput(p.date))}
                      className="rounded-full border border-border-subtle px-3 py-1 text-xs text-text-muted transition-colors hover:border-accent-indigo/50 hover:text-foreground"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                {!editingId && (
                  <label className="flex items-start gap-3 rounded-lg border border-dashed border-accent-indigo/30 bg-accent-indigo/5 p-3">
                    <Switch checked={autoWrite} onCheckedChange={setAutoWrite} className="mt-0.5" />
                    <span className="text-sm">
                      <span className="font-medium">Let AI write it when it posts</span>
                      <span className="block text-xs text-text-muted">
                        Leave content empty — AI writes a fresh post from your topic at the
                        scheduled moment.
                      </span>
                    </span>
                  </label>
                )}
              </div>
            )}
            {schedMode === "now" && (
              <p className="text-xs text-text-muted">
                Publishes immediately to your connected LinkedIn account.
              </p>
            )}
          </Card>

          <Button
            size="lg"
            className="w-full"
            disabled={!canSubmit}
            onClick={() => submitMut.mutate()}
          >
            {submitMut.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <cta.icon className="size-4" />
            )}
            {submitMut.isPending ? "Working…" : cta.label}
          </Button>
        </div>

        {/* ---------- live preview column ---------- */}
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-text-muted">
            Live preview
          </p>
          <LinkedInPreview
            name={authorName}
            avatarUrl={authorAvatar}
            headline={profile?.headline}
            content={
              autoWrite && schedMode === "schedule" && !content.trim()
                ? `✨ AI will write about: ${topic || "your topic"}`
                : content
            }
            hashtags={hashtags}
            media={media}
          />
        </div>
      </div>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-5">
      {children}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] uppercase tracking-tight text-text-muted">{label}</Label>
      {children}
    </div>
  );
}

function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{
    value: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}) {
  return (
    <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-xl border border-border-subtle bg-black/20 p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            onClick={() => onChange(o.value)}
            className={cn(
              "flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active
                ? "bg-accent-indigo text-white shadow"
                : "text-text-muted hover:text-foreground",
            )}
          >
            <o.icon className="size-4" />
            <span className="hidden sm:inline">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
