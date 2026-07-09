import { createFileRoute, useRouteContext, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { generatePost } from "@/lib/ai.functions";
import { generateImage } from "@/lib/ai-image.functions";
import { createPost, updatePost, publishPostNow } from "@/lib/posts.functions";
import { MediaUploader, type MediaAsset } from "@/components/media-uploader";
import { AiImageGenerator } from "@/components/ai-image-generator";
import { isPaidPlan } from "@/lib/plan";
import { LinkedInPreview } from "@/components/linkedin-preview";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { PageHeader } from "@/components/page-header";
import {
  Sparkles,
  PenLine,
  Send,
  CalendarClock,
  FileEdit,
  Loader2,
  X,
  Plus,
  Image as ImageIcon,
  Hash,
  Eye,
  Wand2,
  Linkedin,
} from "lucide-react";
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
  const genImage = useServerFn(generateImage);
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

  // AI image generation is Pro-only; gate the checkbox + generator accordingly.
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
  const isPro = isPaidPlan(sub?.plan);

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
  // Connected LinkedIn identities captured at OAuth. Pro users can have several;
  // the composer lets them choose which one this post publishes from, and the
  // preview reflects that account's name + avatar.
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

  const li = realAccounts.find((a) => a.id === selectedAccountId) ?? realAccounts[0] ?? null;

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
  // "Also generate an image" toggle for the AI post flow.
  const [withImage, setWithImage] = useState(false);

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

  // Mirror MediaUploader's LinkedIn rules for AI-generated images: a post is
  // EITHER up to 9 images OR one video OR one document — never mixed.
  const hasExclusiveMedia = media.some((m) => m.kind === "document" || m.kind === "video");
  const imageCount = media.filter((m) => m.kind === "image").length;
  const canAddImage = !hasExclusiveMedia && imageCount < 9;
  const addImageReason = hasExclusiveMedia
    ? "Remove the attached video/document to add images."
    : imageCount >= 9
      ? "You've reached 9 images (LinkedIn's max)."
      : undefined;

  function addGeneratedImage(asset: MediaAsset) {
    setMedia((prev) => {
      if (prev.some((m) => m.kind === "document" || m.kind === "video")) return prev;
      if (prev.filter((m) => m.kind === "image").length >= 9) return prev;
      return [...prev, asset];
    });
  }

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

  // Generate an image from the AI topic and attach it. Used both by the
  // "Also generate an image" checkbox (chained after the post) and on its own.
  const imageGenMut = useMutation({
    mutationFn: () => genImage({ data: { topic, size: "square" } }),
    onSuccess: (res) => {
      addGeneratedImage({ url: res.url, kind: "image", name: res.name });
      toast.success("Image generated & attached");
    },
    onError: (e: Error) => toast.error(`Image: ${e.message}`),
  });

  const generateMut = useMutation({
    mutationFn: () => generate({ data: { topic, tone, length, audience } }),
    onSuccess: (res) => {
      setContent(res.content);
      setHashtags(res.hashtags);
      setAiUsed(true);
      setAutoWrite(false);
      toast.success("Draft generated — edit it however you like");
      // Chain image generation when requested (Pro-only) and there's room for it.
      if (withImage && isPro && canAddImage) imageGenMut.mutate();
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
    setWithImage(false);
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
            social_account_id: selectedAccountId,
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
              auto_image: withImage,
              social_account_id: selectedAccountId,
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
            social_account_id: selectedAccountId,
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
          social_account_id: selectedAccountId,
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
          eyebrow={editingId ? "Edit Draft" : "Compose"}
          icon={PenLine}
          title={editingId ? "Edit draft" : "Create post"}
          subtitle="Write or generate, add media, then post now or schedule it."
        />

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

            {/* Account picker — only when more than one LinkedIn account is connected. */}
            {realAccounts.length > 1 && (
              <div className="rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5">
                <div className="mb-2.5 flex items-center gap-2">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                    <Linkedin className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold leading-none">Publishing from</p>
                    <p className="mt-1 text-[11px] text-text-muted">
                      Choose which connected account this post goes to.
                    </p>
                  </div>
                </div>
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
            )}

            {assist === "ai" && (
              <div className="group relative overflow-hidden rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/15 via-surface to-surface p-5 sm:p-6">
                <div
                  aria-hidden
                  className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-accent-indigo/25 blur-3xl transition-opacity duration-500 group-hover:opacity-80"
                />
                <div className="relative space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-10 items-center justify-center rounded-xl bg-accent-indigo/20 text-accent-indigo ring-1 ring-inset ring-accent-indigo/30">
                      <Wand2 className="size-5" />
                    </span>
                    <div>
                      <h2 className="text-sm font-semibold leading-none">AI generation</h2>
                      <p className="mt-1 text-[11px] text-text-muted">
                        Describe a topic and we&apos;ll draft a polished post.
                      </p>
                    </div>
                  </div>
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
                  <label
                    className={cn(
                      "flex items-start gap-3 rounded-lg border border-dashed border-accent-indigo/30 bg-black/20 p-3",
                      !isPro && "opacity-70",
                    )}
                  >
                    <Checkbox
                      checked={withImage && isPro}
                      onCheckedChange={(v) => setWithImage(v === true)}
                      disabled={!isPro}
                      className="mt-0.5"
                    />
                    <span className="text-sm">
                      <span className="flex items-center gap-1.5 font-medium">
                        Also generate an image
                        {!isPro && (
                          <span className="rounded-full bg-accent-indigo/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-indigo">
                            Pro
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-text-muted">
                        {isPro
                          ? "Creates a matching AI image from your topic and attaches it. For “write when it posts” schedules, the image is generated at post time."
                          : "AI image generation is a Pro feature. Upgrade to attach AI images to your posts."}
                      </span>
                    </span>
                  </label>
                  <Button
                    onClick={() => generateMut.mutate()}
                    disabled={
                      topic.trim().length < 2 || generateMut.isPending || imageGenMut.isPending
                    }
                    className="w-full"
                  >
                    {generateMut.isPending || imageGenMut.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    {generateMut.isPending
                      ? "Generating…"
                      : imageGenMut.isPending
                        ? "Generating image…"
                        : content
                          ? "Regenerate"
                          : "Generate post"}
                  </Button>
                </div>
              </div>
            )}

            {/* content editor */}
            <Card icon={PenLine} title="Post content">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  Body
                </span>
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
                <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  <Hash className="size-3.5 text-accent-indigo" /> Hashtags
                </span>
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
            <Card
              icon={ImageIcon}
              title="Media"
              badge={<span className="text-[11px] font-normal text-text-muted">optional</span>}
            >
              <MediaUploader
                userId={user.id}
                value={media}
                onChange={setMedia}
                disabled={submitMut.isPending}
              />
              <AiImageGenerator
                onAdd={addGeneratedImage}
                disabled={submitMut.isPending || !canAddImage || !isPro}
                disabledReason={
                  !isPro
                    ? "AI image generation is a Pro feature — upgrade to generate images."
                    : addImageReason
                }
                locked={!isPro}
              />
            </Card>

            {/* schedule */}
            <Card icon={CalendarClock} title="When to post">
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
                      <Switch
                        checked={autoWrite}
                        onCheckedChange={setAutoWrite}
                        className="mt-0.5"
                      />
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
              className="pb-shimmer w-full shadow-lg shadow-accent-indigo/30"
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
            <div className="mb-3 flex items-center gap-2">
              <span className="flex size-7 items-center justify-center rounded-lg bg-accent-emerald/10 text-accent-emerald ring-1 ring-inset ring-accent-emerald/20">
                <Eye className="size-3.5" />
              </span>
              <p className="text-[11px] font-bold uppercase tracking-widest text-text-muted">
                Live preview
              </p>
            </div>
            <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-1">
              <div className="pb-border-glow" />
              <div className="relative">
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
        </div>
      </div>
    </div>
  );
}

function Card({
  children,
  icon: Icon,
  title,
  badge,
}: {
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  title?: string;
  badge?: React.ReactNode;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5">
      <div className="pb-border-glow" />
      <div className="relative space-y-3">
        {title && (
          <div className="flex items-center gap-2.5">
            {Icon && (
              <span className="flex size-8 items-center justify-center rounded-lg bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                <Icon className="size-4" />
              </span>
            )}
            <h2 className="text-sm font-semibold leading-none">{title}</h2>
            {badge}
          </div>
        )}
        {children}
      </div>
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
