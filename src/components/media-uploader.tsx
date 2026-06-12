import { useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { FileText, X, Loader2, UploadCloud, Plus } from "lucide-react";
import { toast } from "sonner";

export type MediaKind = "image" | "document" | "video";
export type MediaAsset = { url: string; kind: MediaKind; name: string };

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DOC_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/msword",
  "application/vnd.ms-powerpoint",
];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/x-m4v"];
const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DOC_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_VIDEO_BYTES = 200 * 1024 * 1024; // 200 MB
const MAX_IMAGES = 9;

function kindOf(type: string): MediaKind | null {
  if (IMAGE_TYPES.includes(type)) return "image";
  if (DOC_TYPES.includes(type)) return "document";
  if (VIDEO_TYPES.includes(type)) return "video";
  return null;
}

// A document or a video takes the whole post — never mixed, never multiple.
const isExclusive = (k: MediaKind) => k === "document" || k === "video";

/**
 * Controlled media picker for the composer. Uploads straight to the public
 * `post-media` Supabase bucket and hands back public URLs. Enforces LinkedIn's
 * rules at the UI layer: a post is EITHER up to 9 images, OR one document,
 * OR one video — never a mix.
 */
export function MediaUploader({
  userId,
  value,
  onChange,
  disabled,
}: {
  userId: string;
  value: MediaAsset[];
  onChange: (next: MediaAsset[]) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const hasExclusive = value.some((m) => isExclusive(m.kind));
  const imageCount = value.filter((m) => m.kind === "image").length;

  async function addFiles(files: File[]) {
    if (!files.length) return;
    setBusy(true);
    try {
      const next = [...value];
      for (const file of files) {
        const kind = kindOf(file.type);
        if (!kind) {
          toast.error(`${file.name}: unsupported type`);
          continue;
        }
        // LinkedIn's Posts API allows only ONE content type per post: multiple
        // images, OR one video, OR one document — never combined. (Text is fine
        // with any.) https://learn.microsoft.com/linkedin/marketing/community-management/shares/posts-api
        if (next.length > 0 && (isExclusive(kind) || next.some((m) => isExclusive(m.kind)))) {
          toast.error(
            "LinkedIn allows images, OR one video, OR one document per post — not combined.",
          );
          continue;
        }
        if (kind === "image" && next.filter((m) => m.kind === "image").length >= MAX_IMAGES) {
          toast.error(`Up to ${MAX_IMAGES} images per post.`);
          continue;
        }
        const limit =
          kind === "image" ? MAX_IMAGE_BYTES : kind === "video" ? MAX_VIDEO_BYTES : MAX_DOC_BYTES;
        if (file.size > limit) {
          toast.error(`${file.name}: ${kind} must be under ${Math.round(limit / 1024 / 1024)} MB`);
          continue;
        }

        const ext = file.name.split(".").pop()?.toLowerCase() || "bin";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("post-media")
          .upload(path, file, { cacheControl: "3600", contentType: file.type, upsert: false });
        if (upErr) {
          toast.error(`${file.name}: ${upErr.message}`);
          continue;
        }
        const { data: pub } = supabase.storage.from("post-media").getPublicUrl(path);
        next.push({ url: pub.publicUrl, kind, name: file.name });
      }
      onChange(next);
    } finally {
      setBusy(false);
    }
  }

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    void addFiles(files);
  }

  function remove(url: string) {
    onChange(value.filter((m) => m.url !== url));
  }

  // Once anything exclusive is attached, or 9 images reached, stop accepting more.
  const full = hasExclusive || imageCount >= MAX_IMAGES;
  const accept =
    value.length === 0
      ? [...IMAGE_TYPES, ...DOC_TYPES, ...VIDEO_TYPES].join(",")
      : IMAGE_TYPES.join(",");

  return (
    <div className="space-y-3">
      {!full && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (disabled) return;
            void addFiles(Array.from(e.dataTransfer.files ?? []));
          }}
          onClick={() => !disabled && !busy && inputRef.current?.click()}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-8 text-center transition-colors",
            dragOver
              ? "border-accent-indigo bg-accent-indigo/10"
              : "border-border-subtle bg-black/20 hover:border-accent-indigo/50",
            disabled && "pointer-events-none opacity-50",
          )}
        >
          {busy ? (
            <Loader2 className="size-6 animate-spin text-accent-indigo" />
          ) : (
            <UploadCloud className="size-6 text-text-muted" />
          )}
          <p className="text-sm font-medium">
            {busy ? "Uploading…" : "Drop media or click to upload"}
          </p>
          <p className="text-xs text-text-muted">
            {value.length > 0
              ? `Add more images (up to ${MAX_IMAGES})`
              : `Up to ${MAX_IMAGES} images (≤10MB), or one video (MP4/MOV, ≤200MB), or one PDF/DOC/PPT (≤100MB)`}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept={accept}
            multiple={value.length === 0}
            className="hidden"
            onChange={onPick}
            disabled={disabled || busy}
          />
        </div>
      )}

      {value.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {value.map((m) => (
            <div
              key={m.url}
              className="group relative aspect-square overflow-hidden rounded-lg border border-border-subtle bg-surface"
            >
              {m.kind === "image" ? (
                <img src={m.url} alt={m.name} className="size-full object-cover" />
              ) : m.kind === "video" ? (
                <video src={m.url} className="size-full object-cover" muted playsInline />
              ) : (
                <div className="flex size-full flex-col items-center justify-center gap-2 p-2 text-center">
                  <FileText className="size-7 text-accent-indigo" />
                  <span className="line-clamp-2 break-all text-[10px] text-text-muted">
                    {m.name}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => remove(m.url)}
                className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-black/70 text-white opacity-0 transition-opacity group-hover:opacity-100"
                aria-label="Remove"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
          {!full && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={disabled || busy}
              className="grid aspect-square place-items-center rounded-lg border border-dashed border-border-subtle text-text-muted hover:border-accent-indigo/50 hover:text-accent-indigo"
            >
              <Plus className="size-6" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
