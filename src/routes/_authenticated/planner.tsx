import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { generateWeeklyPlan } from "@/lib/ai.functions";
import { createPost } from "@/lib/posts.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sparkles, CalendarPlus, Wand2, Clock } from "lucide-react";
import { toast } from "sonner";
import { addDays, format, startOfWeek } from "date-fns";

export const Route = createFileRoute("/_authenticated/planner")({
  head: () => ({ meta: [{ title: "AI Planner — Postbird" }] }),
  component: PlannerPage,
});

type Slot = {
  topic: string;
  date: string; // yyyy-MM-dd
  time: string; // HH:mm
};

function defaultSlots(): Slot[] {
  // Next 5 weekdays starting Monday next week
  const weekStart = startOfWeek(addDays(new Date(), 7), { weekStartsOn: 1 });
  return Array.from({ length: 5 }, (_, i) => ({
    topic: "",
    date: format(addDays(weekStart, i), "yyyy-MM-dd"),
    time: "09:00",
  }));
}

function PlannerPage() {
  const qc = useQueryClient();
  const planFn = useServerFn(generateWeeklyPlan);
  const createFn = useServerFn(createPost);

  const [slots, setSlots] = useState<Slot[]>(() => defaultSlots());
  const [tone, setTone] = useState("professional");
  const [audience, setAudience] = useState("general");
  const [length, setLength] = useState("medium");
  const [generated, setGenerated] = useState<Record<number, { content: string; hashtags: string[] }>>({});

  function patchSlot(i: number, patch: Partial<Slot>) {
    setSlots((s) => s.map((slot, idx) => (idx === i ? { ...slot, ...patch } : slot)));
  }

  function addSlot() {
    const last = slots[slots.length - 1];
    const baseDate = last ? new Date(last.date + "T00:00:00") : new Date();
    setSlots((s) => [
      ...s,
      { topic: "", date: format(addDays(baseDate, 1), "yyyy-MM-dd"), time: last?.time ?? "09:00" },
    ]);
  }

  function removeSlot(i: number) {
    setSlots((s) => s.filter((_, idx) => idx !== i));
    setGenerated((g) => {
      const n = { ...g };
      delete n[i];
      return n;
    });
  }

  const hasAnyTopic = slots.some((s) => s.topic.trim());

  // Preview-generate (optional)
  const previewMut = useMutation({
    mutationFn: async () => {
      const topics: Record<string, string> = {};
      slots.forEach((s, i) => {
        if (s.topic.trim()) topics[`slot_${i}`] = s.topic.trim();
      });
      return planFn({ data: { topics, tone } });
    },
    onSuccess: (res) => {
      const next: Record<number, { content: string; hashtags: string[] }> = {};
      slots.forEach((_, i) => {
        const key = `slot_${i}`;
        if ((res as Record<string, { content: string; hashtags: string[] }>)[key]) {
          next[i] = (res as Record<string, { content: string; hashtags: string[] }>)[key];
        }
      });
      setGenerated(next);
      toast.success("Preview ready");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Schedule + AI-generate at time (no preview needed)
  const autoScheduleMut = useMutation({
    mutationFn: async () => {
      for (const slot of slots) {
        if (!slot.topic.trim()) continue;
        const when = new Date(`${slot.date}T${slot.time}:00`);
        await createFn({
          data: {
            content: "",
            hashtags: [],
            scheduled_at: when.toISOString(),
            status: "scheduled",
            media_urls: [],
            ai_generated: true,
            auto_topic: slot.topic.trim(),
            auto_tone: tone,
            auto_audience: audience,
            auto_length: length,
          },
        });
      }
    },
    onSuccess: () => {
      toast.success("Scheduled. AI will write & publish each post at its time.");
      qc.invalidateQueries({ queryKey: ["posts"] });
      setSlots(defaultSlots());
      setGenerated({});
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Schedule with previewed content
  const scheduleAllMut = useMutation({
    mutationFn: async () => {
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const post = generated[i];
        if (!slot.topic.trim()) continue;
        if (!post) continue;
        const when = new Date(`${slot.date}T${slot.time}:00`);
        await createFn({
          data: {
            content: post.content,
            hashtags: post.hashtags,
            scheduled_at: when.toISOString(),
            status: "scheduled",
            media_urls: [],
            ai_generated: true,
          },
        });
      }
    },
    onSuccess: () => {
      toast.success("All previewed posts scheduled");
      qc.invalidateQueries({ queryKey: ["posts"] });
      setGenerated({});
      setSlots(defaultSlots());
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const hasPreview = useMemo(() => Object.keys(generated).length > 0, [generated]);

  return (
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Planner</h1>
          <p className="text-text-muted">
            Add topics, pick the exact day & time, and AI will write and publish each post automatically.
          </p>
        </div>
      </div>

      {/* Global style controls */}
      <div className="mb-6 grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-surface p-4 md:grid-cols-3">
        <Field label="Tone (applies to all)">
          <Select value={tone} onValueChange={setTone}>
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
        <Field label="Audience">
          <Select value={audience} onValueChange={setAudience}>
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
        <Field label="Length">
          <Select value={length} onValueChange={setLength}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="short">Short</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="long">Long</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      {/* Slots */}
      <div className="space-y-3">
        {slots.map((slot, i) => (
          <div
            key={i}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-border-subtle bg-surface p-4 md:grid-cols-[1fr_160px_120px_auto]"
          >
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-text-muted">Topic</Label>
              <Input
                className="mt-1"
                placeholder="e.g. 5 lessons from shipping our v1"
                value={slot.topic}
                onChange={(e) => patchSlot(i, { topic: e.target.value })}
              />
              {generated[i] && (
                <div className="mt-2 rounded-md border border-accent-indigo/20 bg-canvas p-2">
                  <p className="line-clamp-4 whitespace-pre-line text-xs text-foreground/90">
                    {generated[i].content}
                  </p>
                </div>
              )}
            </div>
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-text-muted">Date</Label>
              <Input
                type="date"
                className="mt-1"
                value={slot.date}
                onChange={(e) => patchSlot(i, { date: e.target.value })}
              />
            </div>
            <div>
              <Label className="text-[10px] uppercase tracking-wider text-text-muted">Time</Label>
              <Input
                type="time"
                className="mt-1"
                value={slot.time}
                onChange={(e) => patchSlot(i, { time: e.target.value })}
              />
            </div>
            <div className="flex items-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeSlot(i)}
                className="text-rose-400"
                disabled={slots.length === 1}
              >
                Remove
              </Button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4">
        <Button variant="outline" size="sm" onClick={addSlot}>
          + Add another post
        </Button>
      </div>

      <div className="mt-8 flex flex-wrap gap-3 border-t border-border-subtle pt-6">
        <Button
          onClick={() => autoScheduleMut.mutate()}
          disabled={!hasAnyTopic || autoScheduleMut.isPending}
          className="shadow-lg shadow-accent-indigo/30"
        >
          <Wand2 className="size-4" />
          {autoScheduleMut.isPending ? "Scheduling..." : "Auto-schedule (AI writes at post time)"}
        </Button>
        <Button
          variant="outline"
          onClick={() => previewMut.mutate()}
          disabled={!hasAnyTopic || previewMut.isPending}
        >
          <Sparkles className="size-4" />
          {previewMut.isPending ? "Writing..." : "Preview drafts now"}
        </Button>
        {hasPreview && (
          <Button
            variant="secondary"
            onClick={() => scheduleAllMut.mutate()}
            disabled={scheduleAllMut.isPending}
          >
            <CalendarPlus className="size-4" />
            Schedule previewed posts
          </Button>
        )}
      </div>

      <p className="mt-4 flex items-center gap-2 text-xs text-text-muted">
        <Clock className="size-3" />
        Posts publish at their scheduled time. LinkedIn publishing is currently stubbed — connect
        your LinkedIn API credentials later to enable real posting.
      </p>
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
