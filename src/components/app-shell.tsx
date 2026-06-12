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
  UserCircle,
  Menu,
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

const nav = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/calendar", icon: Calendar, label: "Calendar" },
  { to: "/create", icon: PenSquare, label: "Create Post" },
  { to: "/drafts", icon: FileText, label: "Drafts" },
  { to: "/loops", icon: Repeat, label: "Auto Loop" },
  { to: "/billing", icon: CreditCard, label: "Billing" },
  { to: "/profile", icon: UserCircle, label: "Profile" },
  { to: "/settings", icon: Settings, label: "Settings" },
] as const;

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
      const { data } = await supabase
        .from("social_accounts")
        .select("is_stub,display_name,platform_user_id")
        .eq("user_id", user.id)
        .eq("platform", "linkedin")
        .maybeSingle();
      return data;
    },
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true });
  }

  const planLabel =
    subscription?.plan === "pro_yearly"
      ? "Pro Yearly"
      : subscription?.plan === "pro_monthly"
        ? "Pro Monthly"
        : "Free Plan";

  return (
    <div className="flex min-h-screen bg-canvas text-foreground">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-hidden border-r border-border-subtle md:flex">
        <div className="flex shrink-0 items-center gap-3 p-6">
          <img src="/logo.png" alt="Postbird" className="h-14 w-auto" />
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-4">
          {nav.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors " +
                  (active
                    ? "bg-white/5 text-foreground"
                    : "text-text-muted hover:bg-white/5 hover:text-foreground")
                }
              >
                <item.icon className="size-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 border-t border-border-subtle p-4">
          <div className="rounded-xl border border-accent-indigo/20 bg-accent-indigo/10 p-4">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent-indigo">
              {planLabel}
            </p>
            <p className="text-xs text-text-muted">Manage in Billing</p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-2 border-b border-border-subtle bg-surface/50 px-4 backdrop-blur-sm md:px-8 [padding-top:env(safe-area-inset-top)]">
          {/* Brand — only on mobile, where the sidebar logo is hidden. */}
          <Link to="/dashboard" className="flex shrink-0 items-center gap-2 md:hidden">
            <img src="/logo.png" alt="Postbird" className="h-10 w-auto" />
          </Link>

          <div className="hidden min-w-0 items-center gap-2 md:flex">
            <Linkedin className="size-4 shrink-0 text-accent-indigo" />
            {linkedin ? (
              <>
                <div className="size-2 shrink-0 animate-pulse rounded-full bg-emerald-500" />
                <span className="truncate text-xs font-medium uppercase tracking-widest text-text-muted">
                  LinkedIn: Connected
                </span>
              </>
            ) : (
              <>
                <div className="size-2 shrink-0 rounded-full bg-zinc-600" />
                <span className="truncate text-xs font-medium uppercase tracking-widest text-text-muted">
                  LinkedIn: Not connected
                </span>
                <Button asChild size="sm" variant="ghost" className="ml-2 h-7 text-xs">
                  <Link to="/settings">Connect</Link>
                </Button>
              </>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2 md:gap-4">
            <Link to="/profile" className="flex items-center gap-4 rounded-lg hover:opacity-90">
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium">{displayName}</p>
                <p className="text-[10px] uppercase text-text-muted">{planLabel}</p>
              </div>
              <Avatar className="outline outline-1 -outline-offset-1 outline-white/10">
                {avatarUrl && <AvatarImage src={avatarUrl} alt={displayName} />}
                <AvatarFallback className="bg-zinc-800 text-xs font-semibold uppercase text-zinc-300">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </Link>
            <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign out">
              <LogOut className="size-4" />
            </Button>
          </div>
        </header>
        {/* Pad the bottom on mobile so content clears the fixed bottom-nav (+ safe area). */}
        <div className="flex-1 pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      </main>

      {/* Mobile bottom navigation — replaces the hidden sidebar on small screens. */}
      <MobileBottomNav pathname={pathname} planLabel={planLabel} onSignOut={handleSignOut} />
    </div>
  );
}

function MobileBottomNav({
  pathname,
  planLabel,
  onSignOut,
}: {
  pathname: string;
  planLabel: string;
  onSignOut: () => void;
}) {
  const moreActive = moreNav.some((i) => isActive(pathname, i.to));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-border-subtle bg-surface/95 px-1 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-sm md:hidden">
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
        <SheetContent side="bottom" className="rounded-t-2xl border-border-subtle bg-surface">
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
                      "flex items-center gap-3 rounded-md px-3 py-3 text-sm font-medium transition-colors " +
                      (active
                        ? "bg-white/5 text-foreground"
                        : "text-text-muted hover:bg-white/5 hover:text-foreground")
                    }
                  >
                    <item.icon className="size-4" />
                    {item.label}
                  </Link>
                </SheetClose>
              );
            })}
          </div>
          <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-2">
            <div className="mb-3 rounded-xl border border-accent-indigo/20 bg-accent-indigo/10 p-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-accent-indigo">
                {planLabel}
              </p>
              <p className="text-xs text-text-muted">Manage in Billing</p>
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
