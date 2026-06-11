import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { generatePost } from "@/lib/ai.functions";
import { createPost } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, Save, CalendarClock } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/create")({
  head: () => ({ meta: [{ title: "Create Post — Postbird" }] }),
  component: CreatePage,
});

function CreatePage() {
  const qc = useQueryClient();
  const generate = useServerFn(generatePost);
  const create = useServerFn(createPost);

  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState<"professional" | "thought-leadership" | "educational" | "friendly" | "corporate">("professional");
  const [length, setLength] = useState<"short" | "medium" | "long">("medium");
  const [audience, setAudience] = useState<"developers" | "recruiters" | "founders" | "marketers" | "general">("general");
  const [content, setContent] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [scheduledAt, setScheduledAt] = useState("");

  const generateMut = useMutation({
    mutationFn: () => generate({ data: { topic, tone, length, audience } }),
    onSuccess: (res) => {
      setContent(res.content);
      setHashtags(res.hashtags);
      toast.success("Draft generated");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveMut = useMutation({
    mutationFn: (mode: "draft" | "scheduled" | "auto") =>
      create({
        data: {
          content: mode === "auto" ? "" : content,
          hashtags: mode === "auto" ? [] : hashtags,
          scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
          status: mode === "draft" ? "draft" : "scheduled",
          media_urls: [],
          ai_generated: mode === "auto" || generateMut.isSuccess,
          auto_topic: mode === "auto" ? topic : null,
          auto_tone: mode === "auto" ? tone : null,
          auto_audience: mode === "auto" ? audience : null,
          auto_length: mode === "auto" ? length : null,
        },
      }),
    onSuccess: (_, mode) => {
      toast.success(
        mode === "draft"
          ? "Draft saved"
          : mode === "auto"
          ? "Scheduled — AI will write & publish at your time"
          : "Post scheduled",
      );
      qc.invalidateQueries({ queryKey: ["posts"] });
      setContent("");
      setHashtags([]);
      setTopic("");
      setScheduledAt("");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Create Post</h1>
        <p className="text-text-muted">Compose by hand or let AI draft the first version.</p>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* AI panel */}
        <div className="space-y-6 rounded-2xl border border-accent-indigo/30 bg-zinc-900 p-6">
          <div className="flex items-center gap-2">
            <Sparkles className="size-5 text-accent-indigo" />
            <h2 className="text-lg font-bold">Generate with AI</h2>
          </div>

          <div className="space-y-2">
            <Label>Post Topic</Label>
            <Textarea
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="How AI is reshaping B2B sales workflows..."
              className="min-h-[90px] bg-black/40"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label="Tone">
              <Select value={tone} onValueChange={(v) => setTone(v as never)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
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
              <Select value={length} onValueChange={(v) => setLength(v as never)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="short">Short</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="long">Long</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <Field label="Audience">
              <Select value={audience} onValueChange={(v) => setAudience(v as never)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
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
            disabled={!topic || generateMut.isPending}
            className="w-full"
          >
            <Sparkles className="size-4" />
            {generateMut.isPending ? "Generating..." : "Generate Post Now"}
          </Button>

          <div className="rounded-md border border-dashed border-accent-indigo/30 bg-accent-indigo/5 p-3">
            <p className="mb-2 text-xs text-text-muted">
              Or skip writing — schedule a time and AI will auto-write & publish at that moment.
            </p>
            <Input
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="mb-2"
            />
            <Button
              variant="outline"
              className="w-full"
              onClick={() => saveMut.mutate("auto")}
              disabled={!topic || !scheduledAt || saveMut.isPending}
            >
              <CalendarClock className="size-4" />
              Auto-schedule (AI writes at post time)
            </Button>
          </div>
        </div>

        {/* Composer */}
        <div className="space-y-6 rounded-2xl border border-border-subtle bg-surface p-6">
          <h2 className="text-lg font-bold">Compose & Schedule</h2>
          <div className="space-y-2">
            <Label>Content</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your LinkedIn post..."
              className="min-h-[220px]"
              maxLength={3000}
            />
            <p className="text-right text-xs text-text-muted">{content.length} / 3000</p>
          </div>

          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {hashtags.map((h) => (
                <span key={h} className="rounded-full bg-accent-indigo/20 px-2 py-0.5 text-xs font-medium text-accent-indigo">
                  {h}
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="when">
              <CalendarClock className="mr-1 inline size-3.5" />
              Schedule for
            </Label>
            <Input
              id="when"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => saveMut.mutate("draft")}
              disabled={!content || saveMut.isPending}
            >
              <Save className="size-4" /> Save Draft
            </Button>
            <Button
              className="flex-1"
              onClick={() => saveMut.mutate("scheduled")}
              disabled={!content || !scheduledAt || saveMut.isPending}
            >
              <CalendarClock className="size-4" /> Schedule
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-[10px] uppercase tracking-tighter text-text-muted">{label}</Label>
      {children}
    </div>
  );
}
