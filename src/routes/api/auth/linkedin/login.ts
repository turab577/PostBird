import { createFileRoute } from "@tanstack/react-router";

// Sign-in with LinkedIn — entry point. The browser hits this (GET) from the
// "Continue with LinkedIn" button, we build a signed login-state and bounce to
// LinkedIn's consent screen. LinkedIn returns to /api/auth/linkedin/callback,
// which mints a Supabase session (see LOGIN_STATE_SUBJECT branch there).

export const Route = createFileRoute("/api/auth/linkedin/login")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const auth = (qs: string) => Response.redirect(new URL(`/auth?${qs}`, url.origin), 302);

        const lk = await import("@/lib/linkedin.server");
        try {
          const cfg = lk.getLinkedInConfig();
          const state = await lk.signState(lk.LOGIN_STATE_SUBJECT, cfg.stateSecret);
          return Response.redirect(lk.buildAuthUrl(cfg, state), 302);
        } catch (e) {
          const reason = e instanceof Error ? e.message : "linkedin_unconfigured";
          return auth(`error=${encodeURIComponent(reason.slice(0, 200))}`);
        }
      },
    },
  },
});
