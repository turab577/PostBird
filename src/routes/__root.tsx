import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SITE_URL, organizationJsonLd, softwareApplicationJsonLd } from "../lib/seo";
import { Toaster } from "@/components/ui/sonner";
import { ConfirmProvider } from "@/components/confirm-modal";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We hit an unexpected error. Try again, or head home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "Postbird — AI LinkedIn Post Scheduler" },
      {
        name: "description",
        content:
          "Postbird is the AI-powered LinkedIn scheduling platform for founders, recruiters, and marketers. Plan a week of content in minutes and publish on autopilot.",
      },
      { name: "author", content: "Postbird" },
      { name: "application-name", content: "Postbird" },
      // Google Search Console domain ownership proof — must stay in <head> on the
      // site root, so it lives on the root route (rendered on every page).
      {
        name: "google-site-verification",
        content: "ADKLgc8Bi7G9zU1gk67JcryttLZMfedVtx_7FU0t51k",
      },
      { property: "og:site_name", content: "Postbird" },
      { property: "og:title", content: "Postbird — AI LinkedIn Post Scheduler" },
      {
        property: "og:description",
        content:
          "AI-powered LinkedIn scheduling and automation for professionals who want to publish consistently.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: SITE_URL },
      { property: "og:image", content: `${SITE_URL}/logo.png` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "Postbird — AI LinkedIn Post Scheduler" },
      {
        name: "twitter:description",
        content:
          "AI-powered LinkedIn scheduling and automation for professionals who want to publish consistently.",
      },
      { name: "twitter:image", content: `${SITE_URL}/logo.png` },
    ],
    links: [
      // Square, multiple-of-48px favicons so Google shows the Postbird mark in
      // search results (a non-square icon is rejected → generic globe fallback).
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", type: "image/png", sizes: "48x48", href: "/icon-48.png" },
      { rel: "icon", type: "image/png", sizes: "96x96", href: "/icon-96.png" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "icon", type: "image/png", sizes: "512x512", href: "/icon-512.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/icon-180.png" },
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      // Load font CSS non-render-blocking: media="print" downloads without blocking
      // first paint; an inline script in the shell flips it to media="all" on load.
      // The system-ui fallback (see styles.css --font-sans) shows text instantly.
      {
        rel: "stylesheet",
        id: "font-css",
        media: "print",
        href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(softwareApplicationJsonLd) }}
        />
      </head>
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){var l=document.getElementById('font-css');if(!l)return;if(l.sheet){l.media='all'}else{l.addEventListener('load',function(){l.media='all'})}})()",
          }}
        />
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();

  useEffect(() => {
    // A recovery link carries its payload in the URL — either the session in the
    // hash (…#type=recovery&access_token=…) or a query param (…?type=recovery /
    // ?token_hash=…&type=recovery / ?code=…). If Supabase's redirect-URL allowlist
    // doesn't include /reset-password it drops the user on the Site URL (e.g. "/")
    // instead — where nothing handles recovery, so they'd end up merely logged in.
    // Catch it here, BEFORE supabase-js parses and strips it, and hand the whole
    // query+hash to the reset form intact.
    if (typeof window !== "undefined" && window.location.pathname !== "/reset-password") {
      const isRecovery =
        window.location.hash.includes("type=recovery") ||
        new URLSearchParams(window.location.search).get("type") === "recovery";
      if (isRecovery) {
        window.location.replace(`/reset-password${window.location.search}${window.location.hash}`);
        return;
      }
    }

    // Lazy-load supabase-js after hydration so it stays out of the initial entry chunk
    // (keeps the landing/critical path lean on slow connections).
    let unsubscribe: (() => void) | undefined;
    let active = true;
    void import("@/integrations/supabase/client").then(({ supabase }) => {
      if (!active) return;
      const { data } = supabase.auth.onAuthStateChange((event) => {
        // A recovery link establishes a session and fires PASSWORD_RECOVERY (not
        // SIGNED_IN). If the reset URL isn't in Supabase's allowlisted Redirect
        // URLs, Supabase drops the user on the Site URL (e.g. /dashboard) instead
        // of /reset-password — so they'd just be logged in and never get to set a
        // new password. Always route recovery sessions to the reset form.
        if (event === "PASSWORD_RECOVERY") {
          if (window.location.pathname !== "/reset-password") {
            void router.navigate({ to: "/reset-password" });
          }
          return;
        }
        if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
        router.invalidate();
        if (event !== "SIGNED_OUT") queryClient.invalidateQueries();
      });
      unsubscribe = () => data.subscription.unsubscribe();
    });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [router, queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ConfirmProvider>
        <Outlet />
      </ConfirmProvider>
      <Toaster richColors theme="dark" />
    </QueryClientProvider>
  );
}
