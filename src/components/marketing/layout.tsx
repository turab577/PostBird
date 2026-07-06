import type { ReactNode } from "react";
import { MarketingHeader, MarketingFooter } from "./site-chrome";

/** Full-page shell for every public marketing route: shared header + footer. */
export function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-foreground">
      <MarketingHeader />
      <main>{children}</main>
      <MarketingFooter />
    </div>
  );
}

/**
 * Ambient aurora + dotted-grid backdrop used behind page heroes. Purely
 * decorative; animation is paused under prefers-reduced-motion via styles.css.
 */
export function AmbientBackground({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`pointer-events-none absolute inset-0 -z-10 overflow-hidden ${className ?? ""}`}
    >
      <div className="pb-grid absolute inset-0" />
      <div className="pb-aurora-a absolute -left-40 -top-24 size-[560px] rounded-full bg-accent-indigo/20 blur-[150px]" />
      <div className="pb-aurora-b absolute -right-32 top-24 size-[480px] rounded-full bg-accent-emerald/10 blur-[150px]" />
    </div>
  );
}

/** Consistent eyebrow → title → subtitle stack used at the top of each page. */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden">
      <AmbientBackground className="[mask-image:linear-gradient(to_bottom,#000_60%,transparent)]" />
      <div className="mx-auto max-w-3xl px-6 pb-16 pt-20 text-center lg:pt-28">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface/60 px-3 py-1 text-xs font-medium text-muted-foreground backdrop-blur">
          {eyebrow}
        </div>
        <h1 className="text-balance text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
          {title}
        </h1>
        {subtitle && (
          <p className="mx-auto mt-6 max-w-2xl text-pretty text-base text-muted-foreground md:text-lg">
            {subtitle}
          </p>
        )}
        {children && <div className="mt-9 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
