import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Globe2, ThumbsUp, MessageSquare, Repeat2, Send, FileText } from "lucide-react";
import type { MediaAsset } from "@/components/media-uploader";

/**
 * Pixel-honest LinkedIn feed-card preview. Renders exactly what the post will
 * look like once published so users compose with confidence.
 */
export function LinkedInPreview({
  name,
  avatarUrl,
  headline,
  content,
  hashtags,
  media,
}: {
  name: string;
  avatarUrl: string | null;
  headline?: string | null;
  content: string;
  hashtags: string[];
  media: MediaAsset[];
}) {
  const tags = hashtags
    .map((h) => (h.startsWith("#") ? h : `#${h}`))
    .map((h) => h.replace(/\s+/g, ""));
  const images = media.filter((m) => m.kind === "image");
  const doc = media.find((m) => m.kind === "document");
  const video = media.find((m) => m.kind === "video");
  const empty = !content.trim() && media.length === 0;

  return (
    <div className="mx-auto w-full max-w-[520px] overflow-hidden rounded-xl border border-border-subtle bg-white text-[#1b1f23] shadow-xl">
      {/* author */}
      <div className="flex items-start gap-2 px-4 pt-4">
        <Avatar className="size-12">
          {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
          <AvatarFallback className="bg-[#0a66c2] text-sm font-semibold uppercase text-white">
            {name.slice(0, 2)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-semibold text-[#1b1f23]">{name || "Your Name"}</p>
          <p className="truncate text-xs text-[#666]">{headline || "Your headline"}</p>
          <p className="flex items-center gap-1 text-xs text-[#666]">
            Now · <Globe2 className="size-3" />
          </p>
        </div>
        <span className="text-lg leading-none text-[#666]">···</span>
      </div>

      {/* body */}
      <div className="px-4 pb-2 pt-2">
        {empty ? (
          <p className="whitespace-pre-wrap text-sm text-[#999]">
            Your post preview will appear here…
          </p>
        ) : (
          <p className="whitespace-pre-wrap break-words text-sm text-[#1b1f23]">{content}</p>
        )}
        {tags.length > 0 && (
          <p className="mt-1 text-sm font-medium text-[#0a66c2]">{tags.join(" ")}</p>
        )}
      </div>

      {/* media */}
      {images.length > 0 && <ImageGrid images={images} />}
      {video && (
        <video
          src={video.url}
          controls
          playsInline
          className="max-h-[460px] w-full bg-black object-contain"
        />
      )}
      {doc && (
        <div className="mx-4 mb-2 flex items-center gap-3 rounded-md border border-[#e0e0e0] bg-[#f3f6f8] p-3">
          <FileText className="size-8 shrink-0 text-[#0a66c2]" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1b1f23]">{doc.name}</p>
            <p className="text-xs text-[#666]">Document</p>
          </div>
        </div>
      )}

      {/* action bar */}
      <div className="mt-1 flex items-center justify-around border-t border-[#e8e8e8] px-2 py-1 text-[#666]">
        {[
          { icon: ThumbsUp, label: "Like" },
          { icon: MessageSquare, label: "Comment" },
          { icon: Repeat2, label: "Repost" },
          { icon: Send, label: "Send" },
        ].map(({ icon: Icon, label }) => (
          <div key={label} className="flex items-center gap-1.5 px-2 py-1.5 text-xs font-medium">
            <Icon className="size-4" />
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}

function ImageGrid({ images }: { images: MediaAsset[] }) {
  const n = images.length;
  if (n === 1) {
    // LinkedIn shows a single image uncropped, scaled to width. object-contain
    // (not cover) so tall/square images aren't sliced (no cut-off heads).
    return (
      <img
        src={images[0].url}
        alt={images[0].name}
        className="max-h-[560px] w-full bg-black/5 object-contain"
      />
    );
  }
  const shown = images.slice(0, 4);
  const extra = n - 4;
  return (
    <div className={`grid gap-0.5 ${n === 2 ? "grid-cols-2" : "grid-cols-2"}`}>
      {shown.map((m, i) => (
        <div key={m.url} className="relative aspect-square overflow-hidden">
          <img src={m.url} alt={m.name} className="size-full object-cover" />
          {i === 3 && extra > 0 && (
            <div className="absolute inset-0 grid place-items-center bg-black/55 text-2xl font-semibold text-white">
              +{extra}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
