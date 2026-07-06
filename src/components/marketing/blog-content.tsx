import type { BlogBlock } from "@/lib/blog";
import { Quote } from "lucide-react";

/** Renders a post's structured blocks to semantic, crawlable HTML. */
export function BlogContent({ blocks }: { blocks: BlogBlock[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((block, i) => {
        switch (block.type) {
          case "p":
            return (
              <p key={i} className="text-[15px] leading-[1.8] text-foreground/85 md:text-base">
                {block.text}
              </p>
            );
          case "h2":
            return (
              <h2 key={i} className="pt-4 text-2xl font-bold tracking-tight text-foreground">
                {block.text}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="pt-2 text-lg font-semibold tracking-tight text-foreground">
                {block.text}
              </h3>
            );
          case "ul":
            return (
              <ul key={i} className="space-y-2.5 pl-1">
                {block.items.map((it, j) => (
                  <li key={j} className="flex gap-3 text-[15px] leading-[1.7] text-foreground/85">
                    <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent-indigo" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={i} className="space-y-3">
                {block.items.map((it, j) => (
                  <li key={j} className="flex gap-3.5 text-[15px] leading-[1.7] text-foreground/85">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-accent-indigo/10 text-xs font-semibold text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
                      {j + 1}
                    </span>
                    <span className="pt-0.5">{it}</span>
                  </li>
                ))}
              </ol>
            );
          case "quote":
            return (
              <figure
                key={i}
                className="relative overflow-hidden rounded-2xl border border-border-subtle bg-surface/60 p-6 pl-14"
              >
                <Quote className="absolute left-5 top-6 size-6 text-accent-indigo/60" />
                <blockquote className="text-lg font-medium leading-relaxed text-foreground">
                  {block.text}
                </blockquote>
                {block.cite && (
                  <figcaption className="mt-3 text-sm text-muted-foreground">
                    — {block.cite}
                  </figcaption>
                )}
              </figure>
            );
          case "callout":
            return (
              <div
                key={i}
                className="rounded-2xl border border-accent-indigo/25 bg-accent-indigo/[0.07] p-5 text-[15px] font-medium leading-relaxed text-foreground/90"
              >
                {block.text}
              </div>
            );
          default:
            return null;
        }
      })}
    </div>
  );
}
