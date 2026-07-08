import { Link, useRouterState, useNavigate, useRouteContext } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Calendar,
  PenSquare,
  FileText,
  Repeat,
  CreditCard,
  Settings,
  LogOut,
  Linkedin,
  Menu,
  Sparkles,
  ChevronRight,
} from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
  SheetTrigger,
} from "@/components/ui/sheet";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useConfirm } from "@/components/confirm-modal";

type NavItem = { to: string; icon: typeof LayoutDashboard; label: string };
type NavGroup = { heading: string; items: NavItem[] };

const navGroups: readonly NavGroup[] = [
  {
    heading: "Workspace",
    items: [
      { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
      { to: "/calendar", icon: Calendar, label: "Calendar" },
      { to: "/create", icon: PenSquare, label: "Create Post" },
      { to: "/drafts", icon: FileText, label: "Drafts" },
      { to: "/loops", icon: Repeat, label: "Auto Loop" },
    ],
  },
  {
    heading: "Account",
    items: [
      { to: "/billing", icon: CreditCard, label: "Billing" },
      { to: "/settings", icon: Settings, label: "Settings" },
    ],
  },
] as const;

const nav = navGroups.flatMap((g) => g.items);

// Bottom-nav shows the 4 most-used destinations; the rest live behind "More".
const PRIMARY_PATHS: readonly string[] = ["/dashboard", "/calendar", "/create", "/loops"];
const primaryNav = nav.filter((i) => PRIMARY_PATHS.includes(i.to));
const moreNav = nav.filter((i) => !PRIMARY_PATHS.includes(i.to));

function isActive(pathname: string, to: string) {
  return pathname === to || pathname.startsWith(to + "/");
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  // User already validated in the /_authenticated beforeLoad — reuse it, no extra getUser() round-trips.
  const { user } = useRouteContext({ from: "/_authenticated" });

  const { data: profile } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name,email,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      return data;
    },
  });

  // Google/OAuth avatar lives in the session metadata; fall back to it so the picture
  // shows immediately, and backfill it into the profile once if not already stored.
  const oauthAvatar =
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;
  const avatarUrl = profile?.avatar_url ?? oauthAvatar;
  const displayName = profile?.full_name ?? profile?.email ?? user.email ?? "—";
  const initials = (profile?.full_name ?? profile?.email ?? "?").slice(0, 2);

  useEffect(() => {
    // Persist the OAuth picture into profiles the first time (RLS lets a user update their row).
    if (profile && !profile.avatar_url && oauthAvatar) {
      supabase
        .from("profiles")
        .update({ avatar_url: oauthAvatar })
        .eq("id", user.id)
        .then(() => {
          queryClient.invalidateQueries({ queryKey: ["profile", user.id] });
        });
    }
  }, [profile, oauthAvatar, user.id, queryClient]);

  const { data: subscription } = useQuery({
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

  const { data: linkedin } = useQuery({
    queryKey: ["linkedin-account", user.id],
    queryFn: async () => {
      // A user may now have several connected accounts — return the first real one
      // (or the first stub) so status indicators keep working with one row.
      const { data } = await supabase
        .from("social_accounts")
        .select("is_stub,display_name,platform_user_id")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .order("is_stub", { ascending: true })
        .order("connected_at", { ascending: false })
        .limit(1);
      return data?.[0] ?? null;
    },
  });

  async function handleSignOut() {
    const ok = await confirm({
      title: "Log out?",
      description: "You'll need to sign in again to get back to your dashboard.",
      confirmLabel: "Log out",
      cancelLabel: "Stay signed in",
      icon: LogOut,
      onConfirm: async () => {
        await queryClient.cancelQueries();
        queryClient.clear();
        await supabase.auth.signOut();
      },
    });
    if (!ok) return;
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const isPro = subscription?.plan === "pro_yearly" || subscription?.plan === "pro_monthly";
  const planLabel =
    subscription?.plan === "pro_yearly"
      ? "Pro Yearly"
      : subscription?.plan === "pro_monthly"
        ? "Pro Monthly"
        : "Free Plan";

  return (
    <div className="relative flex min-h-screen bg-canvas text-foreground">
      {/* Ambient canvas texture — gives the whole app depth without touching any page. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -left-40 top-0 size-[600px] rounded-full bg-accent-indigo/[0.07] blur-[140px]" />
        <div className="absolute -right-40 top-1/3 size-[520px] rounded-full bg-accent-emerald/[0.04] blur-[150px]" />
      </div>

      {/* Sidebar */}
      <aside className="sticky top-0 z-20 hidden h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-border-subtle bg-surface/40 backdrop-blur-xl md:flex">
        <div className="flex shrink-0 items-center gap-3 px-6 py-5">
          <img src="/logo.png" alt="Postbird" className="h-12 w-auto" />
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
          {navGroups.map((group) => (
            <div key={group.heading}>
              <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-text-muted/70">
                {group.heading}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item.to);
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-all " +
                        (active
                          ? "bg-gradient-to-r from-accent-indigo/20 to-accent-indigo/[0.04] text-foreground shadow-sm"
                          : "text-text-muted hover:bg-white/[0.04] hover:text-foreground")
                      }
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-accent-indigo shadow-[0_0_12px_var(--color-accent-indigo)]" />
                      )}
                      <item.icon
                        className={
                          "size-[18px] shrink-0 transition-colors " +
                          (active
                            ? "text-accent-indigo"
                            : "text-text-muted group-hover:text-foreground")
                        }
                      />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 p-3">
          {isPro ? (
            <div className="relative overflow-hidden rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/20 via-surface to-surface p-4">
              <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-accent-indigo/20 blur-2xl" />
              <div className="relative flex items-center gap-2">
                <Sparkles className="size-4 text-accent-indigo" />
                <p className="text-sm font-bold">{planLabel}</p>
              </div>
              <p className="relative mt-1 text-xs text-text-muted">All features unlocked.</p>
            </div>
          ) : (
            <Link
              to="/billing"
              className="group relative block overflow-hidden rounded-2xl border border-accent-indigo/30 bg-gradient-to-br from-accent-indigo/20 via-surface to-surface p-4 transition-colors hover:border-accent-indigo/50"
            >
              <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-accent-indigo/25 blur-2xl transition-opacity group-hover:opacity-80" />
              <div className="relative flex items-center gap-2">
                <span className="flex size-7 items-center justify-center rounded-lg bg-accent-indigo/20 text-accent-indigo ring-1 ring-inset ring-accent-indigo/30">
                  <Sparkles className="size-4" />
                </span>
                <p className="text-sm font-bold">Upgrade to Pro</p>
              </div>
              <p className="relative mt-2 text-xs leading-relaxed text-text-muted">
                Unlimited posts, Auto Loop &amp; AI.
              </p>
              <span className="relative mt-3 inline-flex items-center gap-1 text-xs font-semibold text-accent-indigo">
                View plans{" "}
                <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="relative z-10 flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-border-subtle bg-canvas/70 px-4 backdrop-blur-xl md:px-8 [padding-top:env(safe-area-inset-top)]">
          {/* Brand — only on mobile, where the sidebar logo is hidden. */}
          <Link to="/dashboard" className="flex shrink-0 items-center gap-2 md:hidden">
            <img src="/logo.png" alt="Postbird" className="h-9 w-auto" />
          </Link>

          <div className="hidden min-w-0 items-center md:flex">
            {linkedin ? (
              <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.06] py-1.5 pl-2.5 pr-3">
                <Linkedin className="size-3.5 shrink-0 text-accent-indigo" />
                <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  LinkedIn Connected
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white/[0.02] py-1.5 pl-2.5 pr-2">
                <Linkedin className="size-3.5 shrink-0 text-text-muted" />
                <span className="size-1.5 shrink-0 rounded-full bg-zinc-600" />
                <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  Not connected
                </span>
                <Button asChild size="sm" variant="ghost" className="h-6 px-2 text-[11px]">
                  <Link to="/settings">Connect</Link>
                </Button>
              </span>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-3">
            <Link
              to="/settings"
              hash="profile"
              className="flex items-center gap-3 rounded-full border border-transparent py-1 pl-3 pr-1 transition-colors hover:border-border-subtle hover:bg-white/[0.03]"
            >
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium leading-tight">{displayName}</p>
                <p className="text-[10px] font-medium uppercase tracking-wider text-text-muted">
                  {planLabel}
                </p>
              </div>
              <Avatar className="size-9 ring-2 ring-white/10 ring-offset-2 ring-offset-canvas">
                {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
                <AvatarFallback className="bg-gradient-to-br from-accent-indigo/40 to-accent-indigo/10 text-xs font-semibold uppercase text-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </Link>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              title="Sign out"
              className="text-text-muted hover:text-foreground"
            >
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>
        {/* Pad the bottom on mobile so content clears the fixed bottom-nav (+ safe area). */}
        <div className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      </main>

      {/* Mobile bottom navigation — replaces the hidden sidebar on small screens. */}
      <MobileBottomNav
        pathname={pathname}
        planLabel={planLabel}
        isPro={isPro}
        onSignOut={handleSignOut}
      />
    </div>
  );
}

function MobileBottomNav({
  pathname,
  planLabel,
  isPro,
  onSignOut,
}: {
  pathname: string;
  planLabel: string;
  isPro: boolean;
  onSignOut: () => void;
}) {
  const moreActive = moreNav.some((i) => isActive(pathname, i.to));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-border-subtle bg-canvas/85 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-xl md:hidden">
      {primaryNav.map((item) => {
        const active = isActive(pathname, item.to);
        return (
          <Link
            key={item.to}
            to={item.to}
            className={
              "flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition-colors " +
              (active ? "text-accent-indigo" : "text-text-muted hover:text-foreground")
            }
          >
            <span
              className={
                "flex h-8 w-14 items-center justify-center rounded-full transition-colors " +
                (active ? "bg-accent-indigo/15" : "")
              }
            >
              <item.icon className="size-5" />
            </span>
            {item.label}
          </Link>
        );
      })}

      <Sheet>
        <SheetTrigger
          className={
            "flex flex-1 flex-col items-center justify-center gap-1 py-1.5 text-[10px] font-medium transition-colors " +
            (moreActive ? "text-accent-indigo" : "text-text-muted hover:text-foreground")
          }
        >
          <span
            className={
              "flex h-8 w-14 items-center justify-center rounded-full transition-colors " +
              (moreActive ? "bg-accent-indigo/15" : "")
            }
          >
            <Menu className="size-5" />
          </span>
          More
        </SheetTrigger>
        <SheetContent side="bottom" className="rounded-t-3xl border-border-subtle bg-surface">
          <SheetHeader>
            <SheetTitle>Menu</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2 px-4 pb-2">
            {moreNav.map((item) => {
              const active = isActive(pathname, item.to);
              return (
                <SheetClose asChild key={item.to}>
                  <Link
                    to={item.to}
                    className={
                      "flex items-center gap-3 rounded-xl border px-3 py-3 text-sm font-medium transition-colors " +
                      (active
                        ? "border-accent-indigo/30 bg-accent-indigo/10 text-foreground"
                        : "border-border-subtle bg-white/[0.02] text-text-muted hover:bg-white/5 hover:text-foreground")
                    }
                  >
                    <item.icon className={"size-4 " + (active ? "text-accent-indigo" : "")} />
                    {item.label}
                  </Link>
                </SheetClose>
              );
            })}
          </div>
          <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2">
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-accent-indigo/20 bg-accent-indigo/10 p-3">
              <Sparkles className="size-4 text-accent-indigo" />
              <div>
                <p className="text-xs font-semibold text-foreground">{planLabel}</p>
                <p className="text-[11px] text-text-muted">
                  {isPro ? "All features unlocked" : "Tap to manage in Billing"}
                </p>
              </div>
            </div>
            <SheetClose asChild>
              <Button variant="ghost" className="w-full justify-start gap-3" onClick={onSignOut}>
                <LogOut className="size-4" /> Sign out
              </Button>
            </SheetClose>
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
