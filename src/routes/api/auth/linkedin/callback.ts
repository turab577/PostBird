import { createFileRoute } from "@tanstack/react-router";

// LinkedIn OAuth redirect target. LinkedIn sends the browser here with
// ?code=...&state=... (or ?error=...). We verify the signed state, exchange the
// code for a token, fetch the member identity, store it, then bounce to Settings.
//
// This URL must EXACTLY match LINKEDIN_REDIRECT_URI and the "Authorized redirect
// URL" registered in the LinkedIn app (e.g. https://<host>/api/auth/linkedin/callback).

export const Route = createFileRoute("/api/auth/linkedin/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const settings = (qs: string) =>
          Response.redirect(new URL(`/settings?${qs}`, url.origin), 302);

        const oauthError = url.searchParams.get("error");
        if (oauthError) {
          const desc = url.searchParams.get("error_description") ?? oauthError;
          return settings(`linkedin=error&reason=${encodeURIComponent(desc)}`);
        }

        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        if (!code || !state) return settings("linkedin=error&reason=missing_code");

        const lk = await import("@/lib/linkedin.server");
        try {
          const cfg = lk.getLinkedInConfig();
          const userId = await lk.verifyState(state, cfg.stateSecret);
          if (!userId) return settings("linkedin=error&reason=invalid_state");

          const token = await lk.exchangeCode(cfg, code);
          const info = await lk.fetchUserInfo(token.access_token);

          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const expiresAt = new Date(Date.now() + token.expires_in * 1000).toISOString();

          // LinkedIn's picture URL is a signed CDN link that expires. Copy the
          // image into our public `avatars` bucket so the preview never breaks.
          let avatarUrl = info.picture ?? null;
          if (info.picture) {
            try {
              const imgRes = await fetch(info.picture);
              if (imgRes.ok) {
                const bytes = new Uint8Array(await imgRes.arrayBuffer());
                const ct = imgRes.headers.get("content-type") ?? "image/jpeg";
                const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
                const path = `${userId}/linkedin.${ext}`;
                const { error: upErr } = await supabaseAdmin.storage
                  .from("avatars")
                  .upload(path, bytes, { contentType: ct, upsert: true });
                if (!upErr) {
                  const { data: pub } = supabaseAdmin.storage.from("avatars").getPublicUrl(path);
                  if (pub?.publicUrl) avatarUrl = `${pub.publicUrl}?v=${Date.now()}`;
                }
              }
            } catch {
              // Keep the original URL if the copy fails.
            }
          }

          const { error } = await supabaseAdmin.from("social_accounts").upsert(
            {
              user_id: userId,
              platform: "linkedin",
              platform_user_id: info.sub,
              display_name: info.name ?? info.email ?? "LinkedIn member",
              avatar_url: avatarUrl,
              access_token: token.access_token,
              refresh_token: token.refresh_token ?? null,
              expires_at: expiresAt,
              scope: token.scope ?? lk.LINKEDIN_SCOPE,
              is_stub: false,
            },
            { onConflict: "user_id,platform" },
          );
          if (error) throw error;

          return settings("linkedin=connected");
        } catch (e) {
          const reason = e instanceof Error ? e.message : "connect_failed";
          return settings(`linkedin=error&reason=${encodeURIComponent(reason.slice(0, 200))}`);
        }
      },
    },
  },
});
