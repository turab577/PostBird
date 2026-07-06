import {
  createFileRoute,
  useRouteContext,
  useSearch,
  useNavigate,
  useLocation,
  Link,
} from "@tanstack/react-router";
import { accountLimit, isPaidPlan, ACCOUNT_LIMITS } from "@/lib/plan";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { startLinkedInAuth, disconnectLinkedIn } from "@/lib/posts.functions";
import {
  updateProfile,
  changePassword,
  deleteAccount,
  setAvatarUrl,
} from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Settings as SettingsIcon,
  User,
  KeyRound,
  Trash2,
  Camera,
  Loader2,
  ShieldCheck,
  AtSign,
  Linkedin,
  Link2,
  Plug,
  Plus,
  Lock,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings — Postbird" }] }),
  validateSearch: (s: Record<string, unknown>): { linkedin?: string; reason?: string } => {
    const out: { linkedin?: string; reason?: string } = {};
    if (typeof s.linkedin === "string") out.linkedin = s.linkedin;
    if (typeof s.reason === "string") out.reason = s.reason;
    return out;
  },
  component: SettingsPage,
});

// Horizontal tabs for the unified settings surface.
const TABS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "security", label: "Security", icon: KeyRound },
  { id: "integrations", label: "Integrations", icon: Plug },
  { id: "danger", label: "Danger Zone", icon: Trash2 },
] as const;

type TabId = (typeof TABS)[number]["id"];

function SettingsPage() {
  const { user } = useRouteContext({ from: "/_authenticated" });
  const { hash } = useLocation();

  // Deep-link support: the header avatar links to /settings#profile, etc.
  const [tab, setTab] = useState<TabId>("profile");
  useEffect(() => {
    if (TABS.some((t) => t.id === hash)) setTab(hash as TabId);
  }, [hash]);

  // Sliding underline indicator that follows the active trigger.
  const triggerRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const el = triggerRefs.current[tab];
      if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [tab]);

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name,email,headline,avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      return data;
    },
  });

  const oauthAvatar =
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;

  return (
    <div className="relative overflow-y-auto">
      {/* Ambient glow — anchors the page in the premium design language. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden"
      >
        <div className="pb-aurora-a absolute -left-24 -top-32 size-[460px] rounded-full bg-accent-indigo/20 blur-[120px]" />
        <div className="pb-aurora-b absolute right-0 -top-24 size-[380px] rounded-full bg-accent-emerald/10 blur-[120px]" />
      </div>

      <div className="relative p-4 sm:p-6 md:p-8">
        <PageHeader
          eyebrow="Settings"
          icon={SettingsIcon}
          title="Settings"
          subtitle="Manage your profile, security, and connected accounts — all in one place."
        />

        <Tabs value={tab} onValueChange={(v) => setTab(v as TabId)} className="w-full">
          {/* Premium underline tab bar with a sliding active indicator */}
          <TabsList className="relative mb-8 h-auto w-full justify-start gap-1 overflow-x-auto rounded-none border-b border-border-subtle bg-transparent p-0">
            {TABS.map((t) => {
              const danger = t.id === "danger";
              return (
                <TabsTrigger
                  key={t.id}
                  value={t.id}
                  ref={(el) => {
                    triggerRefs.current[t.id] = el;
                  }}
                  className={
                    "relative z-10 shrink-0 gap-2 rounded-none bg-transparent px-3 py-2.5 text-sm font-medium text-text-muted shadow-none transition-colors hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:shadow-none sm:px-4 " +
                    (danger
                      ? "data-[state=active]:text-accent-rose"
                      : "data-[state=active]:text-foreground")
                  }
                >
                  <t.icon className="size-4" />
                  {t.label}
                </TabsTrigger>
              );
            })}
            {/* Sliding underline */}
            <span
              aria-hidden
              className={
                "pointer-events-none absolute -bottom-px h-0.5 rounded-full transition-all duration-300 ease-out " +
                (tab === "danger"
                  ? "bg-accent-rose shadow-[0_0_10px_var(--color-accent-rose)]"
                  : "bg-accent-indigo shadow-[0_0_10px_var(--color-accent-indigo)]")
              }
              style={{ left: indicator.left, width: indicator.width }}
            />
          </TabsList>

          <TabsContent
            value="profile"
            className="mt-0 space-y-6 duration-300 ease-out animate-in fade-in-0 slide-in-from-bottom-2 focus-visible:ring-0"
          >
            <SectionHeading
              icon={User}
              title="Profile"
              desc="Your public identity and account details."
            />
            <AvatarCard
              userId={user.id}
              avatarUrl={profile?.avatar_url ?? oauthAvatar}
              name={profile?.full_name ?? profile?.email ?? user.email ?? "?"}
            />
            <ProfileForm
              userId={user.id}
              email={profile?.email ?? user.email ?? ""}
              initialName={profile?.full_name ?? ""}
              initialHeadline={profile?.headline ?? ""}
              loading={isLoading}
            />
          </TabsContent>

          <TabsContent
            value="security"
            className="mt-0 space-y-6 duration-300 ease-out animate-in fade-in-0 slide-in-from-bottom-2 focus-visible:ring-0"
          >
            <SectionHeading icon={KeyRound} title="Security" desc="Keep your account protected." />
            <PasswordForm />
          </TabsContent>

          <TabsContent
            value="integrations"
            className="mt-0 space-y-6 duration-300 ease-out animate-in fade-in-0 slide-in-from-bottom-2 focus-visible:ring-0"
          >
            <SectionHeading
              icon={Plug}
              title="Integrations"
              desc="Connect platforms to publish your scheduled posts."
            />
            <LinkedInCard userId={user.id} />
          </TabsContent>

          <TabsContent
            value="danger"
            className="mt-0 space-y-6 duration-300 ease-out animate-in fade-in-0 slide-in-from-bottom-2 focus-visible:ring-0"
          >
            <SectionHeading
              icon={Trash2}
              title="Danger Zone"
              desc="Irreversible actions for your account."
              tone="danger"
            />
            <DangerZone />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

/** Premium section heading shown at the top of each tab panel. */
function SectionHeading({
  icon: Icon,
  title,
  desc,
  tone = "default",
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  desc: string;
  tone?: "default" | "danger";
}) {
  const danger = tone === "danger";
  return (
    <div className="flex items-center gap-3">
      <span
        className={
          "flex size-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset " +
          (danger
            ? "bg-accent-rose/10 text-accent-rose ring-accent-rose/20"
            : "bg-accent-indigo/10 text-accent-indigo ring-accent-indigo/20")
        }
      >
        <Icon className="size-[18px]" />
      </span>
      <div>
        <h2
          className={"text-base font-semibold leading-none " + (danger ? "text-accent-rose" : "")}
        >
          {title}
        </h2>
        <p className="mt-1 text-[12px] text-text-muted">{desc}</p>
      </div>
    </div>
  );
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function AvatarCard({
  userId,
  avatarUrl,
  name,
}: {
  userId: string;
  avatarUrl: string | null;
  name: string;
}) {
  const qc = useQueryClient();
  const setAvatar = useServerFn(setAvatarUrl);
  const [busy, setBusy] = useState(false);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-picking the same file
    if (!file) return;
    if (!ALLOWED_AVATAR_TYPES.includes(file.type))
      return toast.error("Use a JPG, PNG, WebP, or GIF image");
    if (file.size > MAX_AVATAR_BYTES) return toast.error("Image must be under 2 MB");

    setBusy(true);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${userId}/avatar.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("avatars")
        .upload(path, file, { upsert: true, cacheControl: "3600", contentType: file.type });
      if (upErr) throw upErr;

      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(path);
      // Cache-bust so the new image shows even though the path is stable.
      const url = `${pub.publicUrl}?v=${file.size}`;
      await setAvatar({ data: { avatar_url: url } });
      await qc.invalidateQueries({ queryKey: ["profile", userId] });
      toast.success("Profile picture updated");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className="pb-border-glow" />
      {/* Gradient identity banner */}
      <div className="relative h-24 overflow-hidden bg-gradient-to-br from-accent-indigo/25 via-accent-indigo/10 to-transparent">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-8 -top-10 size-36 rounded-full bg-accent-indigo/30 blur-3xl transition-opacity duration-500 group-hover:opacity-80"
        />
      </div>
      <div className="relative px-5 pb-5 sm:px-6 sm:pb-6">
        <div className="-mt-12 flex flex-wrap items-end gap-5">
          <div className="relative">
            <Avatar className="size-24 ring-4 ring-surface outline outline-1 -outline-offset-1 outline-white/10">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
              <AvatarFallback className="bg-zinc-800 text-xl font-semibold uppercase text-zinc-300">
                {name.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            {busy && (
              <div className="absolute inset-0 grid place-items-center rounded-full bg-black/50">
                <Loader2 className="size-5 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1 pb-1">
            <p className="truncate text-base font-semibold">{name}</p>
            <p className="text-xs text-text-muted">PNG, JPG, WebP or GIF, up to 2 MB.</p>
          </div>
          <div className="flex flex-wrap gap-2 pb-1">
            <Button asChild variant="outline" disabled={busy}>
              <label className="cursor-pointer">
                <Camera className="mr-2 size-4" />
                {avatarUrl ? "Change" : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={onPick}
                  disabled={busy}
                />
              </label>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProfileForm({
  userId,
  email,
  initialName,
  initialHeadline,
  loading,
}: {
  userId: string;
  email: string;
  initialName: string;
  initialHeadline: string;
  loading: boolean;
}) {
  const qc = useQueryClient();
  const update = useServerFn(updateProfile);
  const [fullName, setFullName] = useState(initialName);
  const [headline, setHeadline] = useState(initialHeadline);

  // Sync once the query resolves (form mounts before data arrives).
  useEffect(() => setFullName(initialName), [initialName]);
  useEffect(() => setHeadline(initialHeadline), [initialHeadline]);

  const mut = useMutation({
    mutationFn: () =>
      update({ data: { full_name: fullName.trim(), headline: headline.trim() || null } }),
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries({ queryKey: ["profile", userId] });
    },
    onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const dirty =
    fullName.trim() !== initialName || (headline.trim() || "") !== (initialHeadline || "");

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className="pb-border-glow" />
      <div className="relative">
        <div className="flex items-center gap-3 border-b border-border-subtle bg-white/[0.02] p-5 sm:px-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
            <User className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Account details</h3>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Update your display name and headline.
            </p>
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!fullName.trim()) return toast.error("Name is required");
              mut.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label
                htmlFor="email"
                className="flex items-center gap-1.5 text-xs font-medium text-text-muted"
              >
                <AtSign className="size-3.5" /> Email
              </Label>
              <Input id="email" value={email} disabled readOnly />
              <p className="text-xs text-text-muted">Email can't be changed here.</p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fullName" className="text-xs font-medium text-text-muted">
                Full name
              </Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={loading}
                maxLength={120}
                placeholder="Alex Rivers"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="headline" className="text-xs font-medium text-text-muted">
                Headline
              </Label>
              <Input
                id="headline"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                disabled={loading}
                maxLength={200}
                placeholder="Founder @ Acme · Building in public"
              />
            </div>
            <Button
              type="submit"
              disabled={mut.isPending || loading || !dirty}
              className="pb-shimmer w-full shadow-lg shadow-accent-indigo/20 sm:w-auto"
            >
              {mut.isPending ? "Saving..." : "Save changes"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

function PasswordForm() {
  const change = useServerFn(changePassword);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  function reset() {
    setCurrent("");
    setNext("");
    setConfirm("");
  }

  const mut = useMutation({
    mutationFn: () => change({ data: { current_password: current, new_password: next } }),
    onSuccess: () => {
      toast.success("Password changed");
      reset();
      setOpen(false);
    },
    onError: (err: unknown) =>
      toast.error(err instanceof Error ? err.message : "Password change failed"),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 6) return toast.error("New password must be at least 6 characters");
    if (next !== confirm) return toast.error("New passwords don't match");
    if (next === current) return toast.error("New password must differ from the current one");
    mut.mutate();
  }

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface">
      <div className="pb-border-glow" />
      <div className="relative">
        <div className="flex items-center gap-3 border-b border-border-subtle bg-white/[0.02] p-5 sm:px-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold">Password</h3>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Change the password you use to sign in.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 p-5 sm:p-6">
          <div className="flex items-center gap-2.5 text-xs text-text-muted">
            <ShieldCheck className="size-4 text-accent-emerald" />
            <span>Your account is protected by a password.</span>
          </div>
          <Dialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) reset();
            }}
          >
            <DialogTrigger asChild>
              <Button variant="outline">Change password</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Change password</DialogTitle>
                <DialogDescription>
                  Enter your current password and choose a new one.
                </DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={submit}>
                <div className="space-y-1.5">
                  <Label htmlFor="current">Current password</Label>
                  <PasswordInput
                    id="current"
                    autoComplete="current-password"
                    value={current}
                    onChange={(e) => setCurrent(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="next">New password</Label>
                  <PasswordInput
                    id="next"
                    autoComplete="new-password"
                    minLength={6}
                    value={next}
                    onChange={(e) => setNext(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm">Confirm new password</Label>
                  <PasswordInput
                    id="confirm"
                    autoComplete="new-password"
                    minLength={6}
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                  />
                </div>
                <DialogFooter>
                  <DialogClose asChild>
                    <Button type="button" variant="ghost" disabled={mut.isPending}>
                      Cancel
                    </Button>
                  </DialogClose>
                  <Button type="submit" disabled={mut.isPending || !current || !next || !confirm}>
                    {mut.isPending ? "Updating..." : "Update password"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </div>
  );
}

function LinkedInCard({ userId }: { userId: string }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { linkedin: linkedinResult, reason } = useSearch({ from: "/_authenticated/settings" });
  const startAuth = useServerFn(startLinkedInAuth);
  const disconnect = useServerFn(disconnectLinkedIn);

  const { data: accounts } = useQuery({
    queryKey: ["linkedin-accounts", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("social_accounts")
        .select("id,is_stub,display_name,avatar_url,platform_user_id")
        .eq("user_id", userId)
        .eq("platform", "linkedin")
        .order("connected_at", { ascending: false });
      return data ?? [];
    },
  });

  const { data: subscription } = useQuery({
    queryKey: ["subscription", userId],
    queryFn: async () => {
      const { data } = await supabase
        .from("subscriptions")
        .select("plan")
        .eq("user_id", userId)
        .maybeSingle();
      return data;
    },
  });

  const realAccounts = (accounts ?? []).filter((a) => !a.is_stub);
  const limit = accountLimit(subscription?.plan);
  const pro = isPaidPlan(subscription?.plan);

  // Surface the OAuth round-trip result, then strip the query params.
  useEffect(() => {
    if (!linkedinResult) return;
    if (linkedinResult === "connected") {
      toast.success("LinkedIn connected");
      qc.invalidateQueries({ queryKey: ["linkedin-accounts"] });
      qc.invalidateQueries({ queryKey: ["linkedin-account"] });
    } else if (linkedinResult === "error") {
      toast.error(`LinkedIn connection failed: ${reason ?? "unknown error"}`);
    }
    navigate({ to: "/settings", replace: true });
  }, [linkedinResult, reason, navigate, qc]);

  const connectMut = useMutation({
    mutationFn: () => startAuth({}),
    onSuccess: ({ url }) => {
      window.location.href = url;
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const disconnectMut = useMutation({
    mutationFn: (accountId: string) => disconnect({ data: { accountId } }),
    onSuccess: () => {
      toast.success("Account disconnected");
      qc.invalidateQueries({ queryKey: ["linkedin-accounts"] });
      qc.invalidateQueries({ queryKey: ["linkedin-account"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <>
      <div className="group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
        <div className="pb-border-glow" />
        <div className="relative">
          {/* Header row */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-indigo/10 text-accent-indigo ring-1 ring-inset ring-accent-indigo/20 transition-transform group-hover:scale-105">
                <Linkedin className="size-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">LinkedIn</h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-white/[0.03] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-text-muted">
                    {realAccounts.length} / {limit} connected
                  </span>
                </div>
                <p className="mt-1.5 text-sm text-text-muted">
                  {realAccounts.length === 0
                    ? "Connect your LinkedIn account to start publishing."
                    : pro
                      ? "Connect up to three accounts and choose which one each post publishes from."
                      : "Upgrade to Pro to connect up to three LinkedIn accounts."}
                </p>
              </div>
            </div>
          </div>

          {/* Account slots — always three; filled slots show the account,
              empty slots invite another, locked slots prompt an upgrade. */}
          <ul className="mt-5 space-y-2.5">
            {Array.from({ length: ACCOUNT_LIMITS.pro }).map((_, i) => {
              const a = realAccounts[i];

              // Filled slot — a connected account.
              if (a) {
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 rounded-xl border border-border-subtle bg-canvas/50 p-3"
                  >
                    <Avatar className="size-9 shrink-0">
                      {a.avatar_url && (
                        <AvatarImage src={a.avatar_url} alt={a.display_name ?? ""} />
                      )}
                      <AvatarFallback className="bg-zinc-800 text-[11px] font-semibold uppercase text-zinc-300">
                        {(a.display_name ?? a.platform_user_id ?? "LI").slice(0, 2)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {a.display_name ?? a.platform_user_id ?? "LinkedIn account"}
                      </p>
                      <p className="flex items-center gap-1.5 text-[11px] text-accent-emerald">
                        <span className="relative flex size-1.5">
                          <span className="absolute inline-flex size-full animate-ping rounded-full bg-accent-emerald/60" />
                          <span className="relative inline-flex size-1.5 rounded-full bg-accent-emerald" />
                        </span>
                        Connected
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => disconnectMut.mutate(a.id)}
                      disabled={disconnectMut.isPending}
                    >
                      Disconnect
                    </Button>
                  </li>
                );
              }

              // Empty slot within this plan's limit — add another account.
              if (i < limit) {
                return (
                  <li key={`slot-${i}`}>
                    <button
                      type="button"
                      onClick={() => connectMut.mutate()}
                      disabled={connectMut.isPending}
                      className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border-subtle bg-canvas/30 p-3 text-left transition-colors hover:border-accent-indigo/50 hover:bg-accent-indigo/[0.04] disabled:opacity-60"
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-border-subtle text-accent-indigo">
                        <Plus className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium">
                          {connectMut.isPending ? "Redirecting…" : "Add account"}
                        </p>
                        <p className="text-[11px] text-text-muted">
                          Connect a LinkedIn account to this slot
                        </p>
                      </div>
                      <Link2 className="size-4 shrink-0 text-text-muted" />
                    </button>
                  </li>
                );
              }

              // Locked slot — beyond the current plan's limit (Free users).
              return (
                <li
                  key={`slot-${i}`}
                  className="flex items-center gap-3 rounded-xl border border-dashed border-border-subtle bg-white/[0.01] p-3 opacity-80"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full border border-dashed border-border-subtle text-text-muted">
                    <Lock className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text-muted">Add account</p>
                    <p className="text-[11px] text-text-muted">Upgrade to Pro to unlock</p>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link to="/billing">Upgrade</Link>
                  </Button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Security reassurance footnote */}
      <p className="flex items-center gap-2 text-[11px] text-text-muted">
        <ShieldCheck className="size-3.5 text-accent-emerald" />
        Your credentials are encrypted and never shared.
      </p>
    </>
  );
}

function DangerZone() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const del = useServerFn(deleteAccount);
  const [password, setPassword] = useState("");
  const [open, setOpen] = useState(false);

  const mut = useMutation({
    mutationFn: () => del({ data: { current_password: password } }),
    onSuccess: async () => {
      toast.success("Account deleted");
      setOpen(false);
      await qc.cancelQueries();
      qc.clear();
      await supabase.auth.signOut();
      navigate({ to: "/auth", replace: true });
    },
    onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Deletion failed"),
  });

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-accent-rose/30 bg-gradient-to-br from-accent-rose/[0.06] via-surface to-surface">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-accent-rose/20 blur-3xl transition-opacity duration-500 group-hover:opacity-80"
      />
      <div className="relative">
        <div className="flex items-center gap-3 border-b border-accent-rose/20 p-5 sm:px-6">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-rose/10 text-accent-rose ring-1 ring-inset ring-accent-rose/20">
            <Trash2 className="size-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-accent-rose">Delete account</h3>
            <p className="mt-0.5 text-[11px] text-text-muted">
              Permanently delete your account and all associated data. This can't be undone.
            </p>
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <AlertDialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) setPassword("");
            }}
          >
            <AlertDialogTrigger asChild>
              <Button variant="destructive">Delete my account</Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete your account?</AlertDialogTitle>
                <AlertDialogDescription>
                  This permanently removes your profile, posts, schedules, and connected accounts.
                  Enter your password to confirm.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="space-y-1.5">
                <Label htmlFor="del-password">Password</Label>
                <PasswordInput
                  id="del-password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={mut.isPending}>Cancel</AlertDialogCancel>
                <Button
                  variant="destructive"
                  disabled={!password || mut.isPending}
                  onClick={() => mut.mutate()}
                >
                  {mut.isPending ? "Deleting..." : "Permanently delete"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </div>
  );
}
