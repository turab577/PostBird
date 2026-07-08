import { createFileRoute, useNavigate, Link, redirect } from "@tanstack/react-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { checkEmailRegistered, verifyRecaptcha } from "@/lib/auth.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Recaptcha, RECAPTCHA_ENABLED, type RecaptchaHandle } from "@/components/recaptcha";
import { toast } from "sonner";
import { Sparkles, ShieldCheck, ArrowRight, Users, MailCheck } from "lucide-react";
import { robots } from "../lib/seo";

const search = z.object({
  // Persisted in the URL so a reload keeps the current view instead of snapping
  // back to sign-in. "reset" is the forgot-password form.
  mode: z.enum(["signin", "signup", "reset"]).optional(),
  redirect: z.string().optional(),
  error: z.string().optional(),
});

// Forgot-password resend throttle. The deadline is stored in localStorage so the
// countdown survives a page reload and can't be bypassed by refreshing.
const RESET_COOLDOWN_MS = 60_000;
const RESET_STORAGE_KEY = "pb:pw-reset";

type ResetState = { email: string; until: number };

/**
 * Tracks the "reset link sent" state + resend cooldown, persisted across reloads.
 * Re-renders every second while a cooldown is counting down.
 */
function useResetCooldown() {
  const [state, setState] = useState<ResetState | null>(null);
  const [, tick] = useState(0);

  // Hydrate from storage on mount (client only).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RESET_STORAGE_KEY);
      if (raw) setState(JSON.parse(raw) as ResetState);
    } catch {
      /* ignore malformed storage */
    }
  }, []);

  // Tick once a second while the cooldown is active so the countdown updates,
  // then stop the interval once it reaches zero.
  useEffect(() => {
    if (!state || state.until <= Date.now()) return;
    const id = setInterval(() => {
      if (Date.now() >= state.until) clearInterval(id);
      tick((n) => n + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [state]);

  const start = useCallback((email: string) => {
    const next: ResetState = { email, until: Date.now() + RESET_COOLDOWN_MS };
    setState(next);
    try {
      localStorage.setItem(RESET_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  const clear = useCallback(() => {
    setState(null);
    try {
      localStorage.removeItem(RESET_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const remainingMs = state ? Math.max(0, state.until - Date.now()) : 0;
  return { sent: !!state, email: state?.email ?? "", remainingMs, start, clear };
}

export const Route = createFileRoute("/auth")({
  validateSearch: search,
  head: () => ({
    meta: [
      { title: "Sign in — Postbird" },
      {
        name: "description",
        content: "Sign in to Postbird to schedule and automate your LinkedIn posts.",
      },
      robots("noindex, follow"),
    ],
  }),
  beforeLoad: async () => {
    if (typeof window === "undefined") return;
    const { data } = await supabase.auth.getSession();
    if (data.session) throw redirect({ to: "/dashboard" });
  },
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const checkEmailFn = useServerFn(checkEmailRegistered);
  const verifyCaptchaFn = useServerFn(verifyRecaptcha);
  const { mode: initialMode, redirect: redirectTo, error: oauthError } = Route.useSearch();
  const [mode, setMode] = useState<"signin" | "signup" | "reset">(initialMode ?? "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(false);
  // Supabase persists sessions in localStorage by default; this mirrors that toggle in the UI.
  const [remember, setRemember] = useState(true);
  // Sign-up gate: Terms must be accepted and (once configured) reCAPTCHA solved.
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const recaptchaRef = useRef<RecaptchaHandle>(null);
  const cooldown = useResetCooldown();

  // Switch view AND reflect it in the URL, so a reload restores the same view.
  const switchMode = useCallback(
    (next: "signin" | "signup" | "reset") => {
      setMode(next);
      navigate({ to: "/auth", search: (prev) => ({ ...prev, mode: next }), replace: true });
    },
    [navigate],
  );

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (oauthError) toast.error(decodeURIComponent(oauthError));
  }, [oauthError]);

  // Leaving sign-up unmounts the widget; drop any stale token so it can't be reused.
  useEffect(() => {
    if (mode !== "signup") setCaptchaToken(null);
  }, [mode]);

  // Enforces "accept Terms first" + reCAPTCHA before any sign-up path proceeds.
  // Returns true when the flow may continue (always true outside sign-up mode).
  async function passesSignupGate(): Promise<boolean> {
    if (mode !== "signup") return true;
    if (!agreedToTerms) {
      toast.error("Please accept the Terms & Conditions to continue.");
      return false;
    }
    if (RECAPTCHA_ENABLED && !captchaToken) {
      toast.error("Please complete the reCAPTCHA challenge.");
      return false;
    }
    try {
      await verifyCaptchaFn({ data: { token: captchaToken ?? "" } });
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "reCAPTCHA verification failed.");
      recaptchaRef.current?.reset();
      setCaptchaToken(null);
      return false;
    }
  }

  async function handleLinkedIn() {
    if (!(await passesSignupGate())) return;
    setLoading(true);
    // Server route signs a login-state and redirects to LinkedIn's consent screen.
    window.location.href = "/api/auth/linkedin/login";
  }

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "signup" && !(await passesSignupGate())) return;
    setLoading(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/dashboard`,
            data: { full_name: fullName },
          },
        });
        if (error) throw error;
        toast.success("Account created. Check your email if confirmation is required.");
        navigate({ to: redirectTo ?? "/dashboard" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: redirectTo ?? "/dashboard" });
      }
    } catch (err: unknown) {
      // reCAPTCHA tokens are single-use — force a fresh solve after a failed sign-up.
      if (mode === "signup") {
        recaptchaRef.current?.reset();
        setCaptchaToken(null);
      }
      toast.error(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function sendResetLink(targetEmail: string) {
    const trimmed = targetEmail.trim();
    if (!trimmed) return;
    setLoading(true);
    try {
      const { exists } = await checkEmailFn({ data: { email: trimmed } });
      if (!exists) {
        toast.error("No account found with this email.");
        return;
      }
      const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      toast.success("Password reset link sent. Check your email.");
      // Stay on the reset view and start the reload-proof resend cooldown.
      cooldown.start(trimmed);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Could not send reset link");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    if (!(await passesSignupGate())) return;
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) throw error;
      // Browser redirects to Google; session is picked up on return to /dashboard.
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Google sign-in failed");
      setLoading(false);
    }
  }

  const heading =
    mode === "signup"
      ? "Create your account"
      : mode === "reset"
        ? "Reset your password"
        : "Sign in";
  const subheading =
    mode === "signup"
      ? "Start scheduling smarter in 60 seconds — no credit card required."
      : mode === "reset"
        ? "Enter your email and we'll send you a secure reset link."
        : "Welcome back. Let's get you posting.";

  return (
    <div className="relative min-h-screen overflow-hidden bg-canvas text-foreground lg:grid lg:grid-cols-2">
      {/* ─── Left: auth form ─── */}
      <div className="relative flex min-h-screen items-center justify-center px-5 py-12 sm:px-8">
        {/* ambient glow behind the form on narrow screens */}
        <div
          aria-hidden
          className="pb-aurora-a pointer-events-none absolute -left-24 top-10 -z-0 size-[420px] rounded-full bg-accent-indigo/15 blur-[140px] lg:hidden"
        />

        <div className="relative z-10 w-full max-w-sm">
          {/* logo */}
          <Link to="/" className="mb-9 flex items-center justify-center gap-2 lg:justify-start">
            <img src="/logo.png" alt="Postbird" className="h-10 w-auto" />
          </Link>

          <h1 className="text-2xl font-semibold tracking-tight">{heading}</h1>
          <p className="mt-1.5 text-sm text-muted-foreground">{subheading}</p>

          {mode !== "reset" && (
            <>
              {/* social pills, side by side */}
              <div className="mt-7 grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 rounded-full"
                  onClick={handleGoogle}
                  disabled={loading}
                >
                  <GoogleIcon /> Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-12 rounded-full"
                  onClick={handleLinkedIn}
                  disabled={loading}
                >
                  <LinkedInIcon /> LinkedIn
                </Button>
              </div>

              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border-subtle" />
                or use your email
                <span className="h-px flex-1 bg-border-subtle" />
              </div>
            </>
          )}

          {mode === "reset" ? (
            cooldown.sent ? (
              /* Link sent — confirmation + reload-proof resend cooldown. */
              <div className="mt-7 space-y-4">
                <div className="flex items-start gap-3 rounded-2xl border border-accent-emerald/20 bg-accent-emerald/[0.06] p-4">
                  <MailCheck className="mt-0.5 size-5 shrink-0 text-accent-emerald" />
                  <div className="text-sm">
                    <p className="font-medium text-foreground">Check your inbox</p>
                    <p className="mt-1 text-muted-foreground">
                      We sent a password reset link to{" "}
                      <span className="font-medium text-foreground">{cooldown.email}</span>. It can
                      take a minute to arrive — remember to check spam.
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  onClick={() => void sendResetLink(cooldown.email)}
                  disabled={loading || cooldown.remainingMs > 0}
                  className="pb-shimmer h-12 w-full rounded-full shadow-lg shadow-accent-indigo/25"
                >
                  {loading
                    ? "Sending…"
                    : cooldown.remainingMs > 0
                      ? `Resend link in ${Math.ceil(cooldown.remainingMs / 1000)}s`
                      : "Resend link"}
                </Button>
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <button
                    type="button"
                    className="font-medium text-accent-indigo transition-colors hover:text-foreground"
                    onClick={cooldown.clear}
                  >
                    Use a different email
                  </button>
                  <button
                    type="button"
                    className="font-medium text-accent-indigo transition-colors hover:text-foreground"
                    onClick={() => switchMode("signin")}
                  >
                    Back to sign in
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendResetLink(email);
                }}
                className="mt-7 space-y-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="reset-email" className="sr-only">
                    Email
                  </Label>
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email"
                    className="h-12 rounded-full px-5"
                  />
                </div>
                <Button
                  type="submit"
                  className="pb-shimmer h-12 w-full rounded-full shadow-lg shadow-accent-indigo/25"
                  disabled={loading}
                >
                  {loading ? "Sending…" : "Send reset link"}
                </Button>
                <p className="text-center text-sm text-muted-foreground">
                  Remember it?{" "}
                  <button
                    type="button"
                    className="font-medium text-accent-indigo transition-colors hover:text-foreground"
                    onClick={() => switchMode("signin")}
                  >
                    Back to sign in
                  </button>
                </p>
              </form>
            )
          ) : (
            <form onSubmit={handleEmailAuth} className="space-y-3.5">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="sr-only">
                    Full name
                  </Label>
                  <Input
                    id="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    placeholder="Full name"
                    className="h-12 rounded-full px-5"
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="sr-only">
                  Email
                </Label>
                <Input
                  id="email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email"
                  className="h-12 rounded-full px-5"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password" className="sr-only">
                  Password
                </Label>
                <PasswordInput
                  id="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="h-12 rounded-full px-5"
                />
              </div>

              {mode === "signup" && (
                <>
                  {/* Terms must be accepted before an account can be created. */}
                  <label className="flex cursor-pointer select-none items-start gap-2.5 pt-1 text-sm text-muted-foreground">
                    <input
                      type="checkbox"
                      required
                      checked={agreedToTerms}
                      onChange={(e) => setAgreedToTerms(e.target.checked)}
                      className="mt-0.5 size-4 shrink-0 rounded border-border-subtle bg-surface [accent-color:var(--color-accent-indigo)]"
                    />
                    <span>
                      I agree to the{" "}
                      <Link
                        to="/terms"
                        className="font-medium text-accent-indigo underline-offset-2 hover:underline"
                      >
                        Terms &amp; Conditions
                      </Link>{" "}
                      and{" "}
                      <Link
                        to="/privacy"
                        className="font-medium text-accent-indigo underline-offset-2 hover:underline"
                      >
                        Privacy Policy
                      </Link>
                      .
                    </span>
                  </label>

                  {RECAPTCHA_ENABLED && (
                    <Recaptcha ref={recaptchaRef} onChange={setCaptchaToken} className="pt-1" />
                  )}
                </>
              )}

              <Button
                type="submit"
                className="pb-shimmer h-12 w-full rounded-full shadow-lg shadow-accent-indigo/25"
                disabled={
                  loading ||
                  (mode === "signup" && (!agreedToTerms || (RECAPTCHA_ENABLED && !captchaToken)))
                }
              >
                {loading ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
                {!loading && <ArrowRight className="size-4" />}
              </Button>

              {/* forgot + remember row */}
              <div className="flex items-center justify-between pt-1">
                <label className="flex cursor-pointer select-none items-center gap-2 text-sm text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="size-4 rounded border-border-subtle bg-surface [accent-color:var(--color-accent-indigo)]"
                  />
                  Keep me signed in
                </label>
                {mode === "signin" && (
                  <button
                    type="button"
                    className="text-sm font-medium text-accent-indigo transition-colors hover:text-foreground"
                    onClick={() => switchMode("reset")}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
            </form>
          )}

          {mode !== "reset" && (
            <p className="mt-8 text-center text-sm text-muted-foreground lg:text-left">
              {mode === "signup" ? "Already have an account?" : "New to Postbird?"}{" "}
              <button
                type="button"
                className="font-medium text-accent-indigo transition-colors hover:text-foreground"
                onClick={() => switchMode(mode === "signup" ? "signin" : "signup")}
              >
                {mode === "signup" ? "Sign in" : "Create account"}
              </button>
            </p>
          )}

          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground lg:text-left">
            By continuing you agree to our{" "}
            <Link
              to="/terms"
              className="font-medium text-accent-indigo underline underline-offset-2 hover:text-foreground"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              to="/privacy"
              className="font-medium text-accent-indigo underline underline-offset-2 hover:text-foreground"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </div>

      {/* ─── Right: branded showcase panel (desktop only) ─── */}
      <div className="relative hidden p-4 lg:block xl:p-6">
        <ShowcasePanel mode={mode} onSwitch={switchMode} />
      </div>
    </div>
  );
}

/** Right-hand indigo showcase card shown on large screens. */
function ShowcasePanel({
  mode,
  onSwitch,
}: {
  mode: "signin" | "signup" | "reset";
  onSwitch: (m: "signin" | "signup") => void;
}) {
  const isSignup = mode === "signup";
  const headline = isSignup ? "Welcome back to Postbird" : "Grow on LinkedIn, on autopilot";
  const body = isSignup
    ? "Already part of the flock? Sign in to pick up right where you left off."
    : "Plan a week of AI-written posts in minutes and let Postbird publish them on the exact minute — every weekday.";
  const ctaLabel = isSignup ? "Sign in instead" : "Create your account";

  return (
    <div className="relative flex h-full min-h-[640px] flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br from-accent-indigo-soft via-accent-indigo to-[oklch(0.32_0.13_277)] p-10 text-white shadow-2xl xl:p-14">
      {/* geometric facets */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-90"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in oklch, #fff 14%, transparent) 0%, transparent 38%)",
          clipPath: "polygon(0 0, 62% 0, 0 78%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(300deg, color-mix(in oklch, #000 22%, transparent) 0%, transparent 45%)",
          clipPath: "polygon(100% 100%, 100% 30%, 35% 100%)",
        }}
      />
      {/* soft glows */}
      <div
        aria-hidden
        className="pb-aurora-b pointer-events-none absolute -right-16 -top-16 size-[360px] rounded-full bg-white/15 blur-[120px]"
      />
      <div
        aria-hidden
        className="pb-aurora-a pointer-events-none absolute -bottom-24 -left-10 size-[360px] rounded-full bg-accent-emerald/20 blur-[130px]"
      />

      {/* top: brand pill */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-xs font-medium backdrop-blur">
          <Sparkles className="size-3.5" />
          AI content for LinkedIn
        </div>
        <span className="text-sm font-semibold tracking-tight">Postbird</span>
      </div>

      {/* middle: headline */}
      <div className="relative z-10 max-w-md">
        <h2 className="text-balance text-4xl font-bold leading-[1.1] tracking-tight xl:text-5xl">
          {headline}
        </h2>
        <p className="mt-5 text-pretty text-base/relaxed text-white/80">{body}</p>

        <Button
          type="button"
          onClick={() => onSwitch(isSignup ? "signin" : "signup")}
          className="mt-8 h-12 rounded-full bg-white px-7 text-accent-indigo shadow-lg hover:bg-white/90"
        >
          {ctaLabel}
          <ArrowRight className="size-4" />
        </Button>
      </div>

      {/* bottom: trust row */}
      <div className="relative z-10 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/80">
        <span className="inline-flex items-center gap-2">
          <Users className="size-4" />
          Trusted by thousands of creators
        </span>
        <span className="inline-flex items-center gap-2">
          <ShieldCheck className="size-4" />
          Bank-grade security
        </span>
      </div>
    </div>
  );
}

function LinkedInIcon() {
  return (
    <svg className="size-4" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.55V9h3.57v11.45zM22.22 0H1.77C.8 0 0 .78 0 1.74v20.52C0 23.22.79 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.74V1.74C24 .78 23.2 0 22.22 0z" />
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-4" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.6-6 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.5 29.3 4.5 24 4.5 13.2 4.5 4.5 13.2 4.5 24S13.2 43.5 24 43.5 43.5 34.8 43.5 24c0-1.2-.1-2.4-.3-3.5z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 16 19 13 24 13c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.5 29.3 4.5 24 4.5c-7.4 0-13.9 4.2-17.1 10.2z"
      />
      <path
        fill="#4CAF50"
        d="M24 43.5c5.2 0 9.9-2 13.5-5.2l-6.2-5.3c-2 1.4-4.5 2.3-7.3 2.3-5.2 0-9.6-3.3-11.2-8L6.2 32C9.3 38.6 16.1 43.5 24 43.5z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.3C41 35.3 43.5 30.1 43.5 24c0-1.2-.1-2.4-.3-3.5z"
      />
    </svg>
  );
}
