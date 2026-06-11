import { createFileRoute, useRouteContext, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { updateProfile, changePassword, deleteAccount, setAvatarUrl } from "@/lib/account.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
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
import { User, KeyRound, Trash2, Camera, Loader2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — Postbird" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { user } = useRouteContext({ from: "/_authenticated" });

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
    <div className="overflow-y-auto p-4 sm:p-6 md:p-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Profile</h1>
        <p className="text-text-muted">Manage your account details and security.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="grid gap-6">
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
        </div>
        <div className="grid gap-6">
          <PasswordForm />
          <DangerZone />
        </div>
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
    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) return toast.error("Use a JPG, PNG, WebP, or GIF image");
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
    <Card>
      <CardHeader>
        <CardTitle>Profile picture</CardTitle>
        <CardDescription>PNG, JPG, WebP or GIF, up to 2 MB.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-5">
          <div className="relative">
            <Avatar className="size-20 outline outline-1 -outline-offset-1 outline-white/10">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={name} />}
              <AvatarFallback className="bg-zinc-800 text-lg font-semibold uppercase text-zinc-300">
                {name.slice(0, 2)}
              </AvatarFallback>
            </Avatar>
            {busy && (
              <div className="absolute inset-0 grid place-items-center rounded-full bg-black/50">
                <Loader2 className="size-5 animate-spin text-white" />
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" disabled={busy}>
              <label className="cursor-pointer">
                <Camera className="mr-2 size-4" />
                {avatarUrl ? "Change" : "Upload"}
                <input type="file" accept="image/*" className="hidden" onChange={onPick} disabled={busy} />
              </label>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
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
    mutationFn: () => update({ data: { full_name: fullName.trim(), headline: headline.trim() || null } }),
    onSuccess: () => {
      toast.success("Profile updated");
      qc.invalidateQueries({ queryKey: ["profile", userId] });
    },
    onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Update failed"),
  });

  const dirty = fullName.trim() !== initialName || (headline.trim() || "") !== (initialHeadline || "");

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-accent-indigo/10">
            <User className="size-5 text-accent-indigo" />
          </div>
          <div>
            <CardTitle>Account details</CardTitle>
            <CardDescription>Update your display name and headline.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!fullName.trim()) return toast.error("Name is required");
            mut.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} disabled readOnly />
            <p className="text-xs text-text-muted">Email can't be changed here.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fullName">Full name</Label>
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
            <Label htmlFor="headline">Headline</Label>
            <Input
              id="headline"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              disabled={loading}
              maxLength={200}
              placeholder="Founder @ Acme · Building in public"
            />
          </div>
          <Button type="submit" disabled={mut.isPending || loading || !dirty}>
            {mut.isPending ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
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
    onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Password change failed"),
  });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 6) return toast.error("New password must be at least 6 characters");
    if (next !== confirm) return toast.error("New passwords don't match");
    if (next === current) return toast.error("New password must differ from the current one");
    mut.mutate();
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-accent-indigo/10">
            <KeyRound className="size-5 text-accent-indigo" />
          </div>
          <div>
            <CardTitle>Password</CardTitle>
            <CardDescription>Change the password you use to sign in.</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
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
              <DialogDescription>Enter your current password and choose a new one.</DialogDescription>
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
      </CardContent>
    </Card>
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
    <Card className="border-red-500/30">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-xl bg-red-500/10">
            <Trash2 className="size-5 text-red-400" />
          </div>
          <div>
            <CardTitle className="text-red-400">Delete account</CardTitle>
            <CardDescription>
              Permanently delete your account and all associated data. This can't be undone.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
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
      </CardContent>
    </Card>
  );
}
