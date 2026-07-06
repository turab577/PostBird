import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Menu, X, ArrowRight } from "lucide-react";

/** Primary marketing navigation, shared by every public page. */
const NAV = [
  { label: "Home", to: "/" as const, exact: true },
  { label: "Features", to: "/features" as const },
  { label: "Blog", to: "/blog" as const },
  { label: "Pricing", to: "/" as const, hash: "pricing" },
  { label: "Contact", to: "/contact" as const },
  { label: "Support", to: "/support" as const },
];

/** Lightweight auth probe — lazy-loads supabase so the public entry stays lean. */
function useIsAuthed() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    let unsub: (() => void) | undefined;
    void import("@/integrations/supabase/client").then(({ supabase }) => {
      if (!active) return;
      supabase.auth.getSession().then(({ data }) => active && setAuthed(!!data.session));
      const { data } = supabase.auth.onAuthStateChange((_e, s) => active && setAuthed(!!s));
      unsub = () => data.subscription.unsubscribe();
    });
    return () => {
      active = false;
      unsub?.();
    };
  }, []);
  return authed;
}

function AuthButtons({ onNavigate }: { onNavigate?: () => void }) {
  const authed = useIsAuthed();
  if (authed) {
    return (
      <Button asChild size="sm" onClick={onNavigate}>
        <Link to="/dashboard">Dashboard</Link>
      </Button>
    );
  }
  return (
    <>
      <Button asChild variant="ghost" size="sm" onClick={onNavigate}>
        <Link to="/auth">Sign in</Link>
      </Button>
      <Button asChild size="sm" className="shadow-lg shadow-accent-indigo/30" onClick={onNavigate}>
        <Link to="/auth" search={{ mode: "signup" }}>
          Start free
        </Link>
      </Button>
    </>
  );
}

export function MarketingHeader() {
  const [open, setOpen] = useState(false);

  // Lock body scroll while the mobile sheet is open.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-border-subtle bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <Link to="/" className="flex items-center gap-2" aria-label="Postbird home">
          <img src="/logo.png" alt="Postbird" className="h-8 w-auto" />
        </Link>

        <nav className="hidden items-center gap-8 text-sm text-muted-foreground md:flex">
          {NAV.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              hash={item.hash}
              activeOptions={item.exact ? { exact: true } : undefined}
              className="relative transition-colors hover:text-foreground [&.active]:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <AuthButtons />
        </div>

        {/* Mobile trigger */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex size-9 items-center justify-center rounded-lg border border-border-subtle text-muted-foreground transition-colors hover:text-foreground md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {/* Mobile sheet */}
      {open && (
        <div className="border-t border-border-subtle bg-canvas/95 backdrop-blur-xl duration-200 animate-in fade-in-0 slide-in-from-top-2 md:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-6 py-4">
            {NAV.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                hash={item.hash}
                activeOptions={item.exact ? { exact: true } : undefined}
                onClick={() => setOpen(false)}
                className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:bg-surface hover:text-foreground [&.active]:bg-surface [&.active]:text-foreground"
              >
                {item.label}
                <ArrowRight className="size-4 opacity-40" />
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2 border-t border-border-subtle pt-4">
              <AuthButtons onNavigate={() => setOpen(false)} />
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

export function MarketingFooter() {
  const year = new Date().getFullYear();
  const columns = [
    {
      title: "Product",
      links: [
        { label: "Features", to: "/features" as const, hash: undefined as string | undefined },
        { label: "Pricing", to: "/" as const, hash: "pricing" },
        { label: "Blog", to: "/blog" as const, hash: undefined },
      ],
    },
    {
      title: "Company",
      links: [
        { label: "Contact", to: "/contact" as const, hash: undefined },
        { label: "Support", to: "/support" as const, hash: undefined },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Privacy", to: "/privacy" as const, hash: undefined },
        { label: "Terms", to: "/terms" as const, hash: undefined },
        { label: "Refund Policy", to: "/refund" as const, hash: undefined },
      ],
    },
  ];

  return (
    <footer className="border-t border-border-subtle bg-surface/30">
      <div className="mx-auto max-w-6xl px-6 py-14">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
          <div className="col-span-2 md:col-span-2">
            <Link to="/" className="flex items-center gap-2" aria-label="Postbird home">
              <img src="/logo.png" alt="Postbird" className="h-8 w-auto" />
            </Link>
            <p className="mt-4 max-w-xs text-sm text-muted-foreground">
              The AI-powered LinkedIn scheduler. Plan a week of content in minutes and publish on
              autopilot.
            </p>
          </div>
          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {col.title}
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link
                      to={l.to}
                      hash={l.hash}
                      className="text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 flex flex-col items-center justify-between gap-3 border-t border-border-subtle pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>© {year} Postbird. Schedule. Automate. Grow.</p>
          <p>Made for serious creators on LinkedIn.</p>
        </div>
      </div>
    </footer>
  );
}
