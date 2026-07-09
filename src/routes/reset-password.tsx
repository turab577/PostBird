import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { robots } from "../lib/seo";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [{ title: "Reset password — Postbird" }, robots("noindex, follow")],
  }),
  component: ResetPasswordPage,
});

type Phase = "checking" | "ready" | "invalid";

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<Phase>("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);

  // A Supabase recovery link can arrive in several shapes depending on project
  // config, and we must end up with an active recovery session before the form
  // is usable:
  //   • hash session (#access_token=…&type=recovery) — detectSessionInUrl parses
  //     it automatically and fires PASSWORD_RECOVERY.
  //   • ?token_hash=…&type=recovery — must be exchanged via verifyOtp().
  //   • ?code=… (PKCE) — must be exchanged via exchangeCodeForSession().
  //   • #error=…&error_description=… — the link was expired/already used.
  useEffect(() => {
    if (typeof window === "undefined") return;
    let settled = false;
    const ready = () => {
      settled = true;
      setPhase("ready");
    };

    // Surface an expired/used link straight away instead of waiting for a timeout.
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const searchParams = new URLSearchParams(window.location.search);
    if (hashParams.get("error") || searchParams.get("error")) {
      setPhase("invalid");
      return;
    }

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) ready();
    });

    // Establish the session for the query-param link formats that supabase-js
    // does not auto-consume, then fall back to any existing/hash session.
    (async () => {
      const tokenHash = searchParams.get("token_hash");
      const code = searchParams.get("code");
      try {
        if (tokenHash) {
          const { error } = await supabase.auth.verifyOtp({
            type: "recovery",
            token_hash: tokenHash,
          });
          if (error) throw error;
          ready();
          return;
        }
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
          ready();
          return;
        }
      } catch {
        setPhase("invalid");
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (data.session) ready();
    })();

    // If no recovery session shows up shortly, the link is missing/expired.
    const t = setTimeout(() => {
      if (!settled) setPhase("invalid");
    }, 4000);

    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 6) {
      toast.error("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      toast.success("Password updated. You're signed in.");
      navigate({ to: "/dashboard" });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
      <div className="w-full max-w-sm">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <img src="/logo.png" alt="Postbird" className="h-12 w-auto" />
        </Link>
        <div className="rounded-2xl border border-border-subtle bg-surface p-6">
          <h1 className="text-xl font-semibold tracking-tight">Set a new password</h1>

          {phase === "checking" && (
            <p className="mt-2 text-sm text-muted-foreground">Verifying your reset link…</p>
          )}

          {phase === "invalid" && (
            <>
              <p className="mt-2 text-sm text-muted-foreground">
                This reset link is invalid or has expired. Request a new one.
              </p>
              <Button asChild className="mt-6 w-full">
                <Link to="/auth">Back to sign in</Link>
              </Button>
            </>
          )}

          {phase === "ready" && (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="new-password">New password</Label>
                <PasswordInput
                  id="new-password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm-password">Confirm password</Label>
                <PasswordInput
                  id="confirm-password"
                  required
                  minLength={6}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••"
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "..." : "Update password"}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
