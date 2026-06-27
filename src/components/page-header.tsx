import type { ReactNode } from "react";

/**
 * Shared premium page header used across every authenticated page.
 * Renders an eyebrow + gradient-clipped title + subtitle on the left,
 * with optional actions on the right, over a subtle ambient glow.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  actions?: ReactNode;
}) {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-8 left-0 size-72 rounded-full bg-accent-indigo/10 blur-[120px]"
      />
      <div className="relative mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {eyebrow && (
            <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white/[0.03] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-muted">
              {Icon && <Icon className="size-3.5 text-accent-indigo" />}
              {eyebrow}
            </p>
          )}
          <h1 className="bg-gradient-to-br from-white to-white/55 bg-clip-text text-2xl font-bold tracking-tight text-transparent sm:text-4xl">
            {title}
          </h1>
          {subtitle && <p className="mt-1.5 text-sm text-text-muted sm:text-base">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
