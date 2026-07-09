import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { generateImage } from "@/lib/ai-image.functions";
import type { MediaAsset } from "@/components/media-uploader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Sparkles, Loader2, Wand2 } from "lucide-react";
import { toast } from "sonner";

type Size = "square" | "portrait" | "landscape";

const SIZES: Array<{ value: Size; label: string; ratio: string }> = [
  { value: "square", label: "Square", ratio: "1:1" },
  { value: "landscape", label: "Landscape", ratio: "4:3" },
  { value: "portrait", label: "Portrait", ratio: "3:4" },
];

/**
 * Prompt-to-image generator for the composer. Calls the free multi-provider
 * gateway (Together → Hugging Face → Cloudflare → Gemini → Pollinations) and,
 * on success, hands the stored image back as a MediaAsset via onAdd.
 */
export function AiImageGenerator({
  onAdd,
  disabled,
  disabledReason,
  locked,
}: {
  onAdd: (asset: MediaAsset) => void;
  disabled?: boolean;
  disabledReason?: string;
  /** Pro-gated: show a "Pro" badge instead of just a disabled state. */
  locked?: boolean;
}) {
  const generate = useServerFn(generateImage);
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState<Size>("square");

  const gen = useMutation({
    mutationFn: () => generate({ data: { prompt: prompt.trim(), size } }),
    onSuccess: (res) => {
      onAdd({ url: res.url, kind: "image", name: res.name });
      toast.success("Image generated — added to your post");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const blocked = disabled || gen.isPending;

  return (
    <div className="space-y-3 rounded-xl border border-dashed border-accent-indigo/30 bg-accent-indigo/5 p-3">
      <div className="flex items-center gap-2">
        <Sparkles className="size-3.5 text-accent-indigo" />
        <span className="text-xs font-semibold">Generate an image with AI</span>
        {locked && (
          <span className="rounded-full bg-accent-indigo/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent-indigo">
            Pro
          </span>
        )}
      </div>

      <Textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Describe the image — e.g. a minimalist illustration of a rocket over a city skyline, soft gradients"
        rows={2}
        disabled={blocked}
        className="resize-none text-sm"
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg border border-border-subtle bg-black/20 p-1">
          {SIZES.map((s) => {
            const active = s.value === size;
            return (
              <button
                key={s.value}
                type="button"
                onClick={() => setSize(s.value)}
                disabled={blocked}
                className={cn(
                  "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors",
                  active
                    ? "bg-accent-indigo/20 text-accent-indigo"
                    : "text-text-muted hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>

        <Button
          type="button"
          size="sm"
          className="ml-auto h-8"
          onClick={() => gen.mutate()}
          disabled={blocked || prompt.trim().length < 3}
        >
          {gen.isPending ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Wand2 className="size-3.5" />
          )}
          {gen.isPending ? "Generating…" : "Generate"}
        </Button>
      </div>

      {disabled && disabledReason && (
        <p className="text-[11px] text-text-muted">{disabledReason}</p>
      )}
    </div>
  );
}
