import { createFileRoute } from "@tanstack/react-router";

// LinkedIn OAuth redirect target. LinkedIn sends the browser here with
// ?code=...&state=... (or ?error=...). We verify the signed state, exchange the
// code for a token, fetch the member identity, then either:
//   - connect:  store the account against the already-signed-in user (state
//               carries their userId), bounce to Settings.
//   - login:    state carries LOGIN_STATE_SUBJECT — create/find the Supabase
//               user, mint a session, bounce to /dashboard.
//
// This URL must EXACTLY match LINKEDIN_REDIRECT_URI and the "Authorized redirect
// URL" registered in the LinkedIn app (e.g. https://<host>/api/auth/linkedin/callback).

import type { LinkedInUserInfo, TokenResponse } from "@/lib/linkedin.server";

// Copy LinkedIn's expiring CDN avatar into our public `avatars` bucket (so the
// preview never breaks) and upsert the social_accounts row. Best-effort.
async function persistLinkedInAccount(
  userId: string,
  info: LinkedInUserInfo,
  token: TokenResponse,
  scopeFallback: string,
  rejectDuplicate = false,
) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const expiresAt = new Date(Date.now() + token.expires_in * 1000).toISOString();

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

  const row = {
    user_id: userId,
    platform: "linkedin" as const,
    platform_user_id: info.sub,
    display_name: info.name ?? info.email ?? "LinkedIn member",
    avatar_url: avatarUrl,
    access_token: token.access_token,
    refresh_token: token.refresh_token ?? null,
    expires_at: expiresAt,
    scope: token.scope ?? scopeFallback,
    is_stub: false,
  };

  // Is this identity already connected for this user? On an explicit connect we
  // reject the duplicate; on login we just refresh the token (re-connecting the
  // same account never counts against the plan limit).
  const { data: existing } = await supabaseAdmin
    .from("social_accounts")
    .select("id,is_stub")
    .eq("user_id", userId)
    .eq("platform", "linkedin")
    .eq("platform_user_id", info.sub)
    .maybeSingle();

  if (existing) {
    if (rejectDuplicate && !existing.is_stub) {
      throw new Error(
        `${info.name ?? "This LinkedIn account"} is already connected.`,
      );
    }
    const { error } = await supabaseAdmin.from("social_accounts").update(row).eq("id", existing.id);
    if (error) throw error;
    return;
  }

  // New account — enforce the per-plan cap (Free = 1, Pro = 3).
  const { accountLimit } = await import("@/lib/plan");
  const [{ count }, { data: sub }] = await Promise.all([
    supabaseAdmin
      .from("social_accounts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("platform", "linkedin"),
    supabaseAdmin.from("subscriptions").select("plan").eq("user_id", userId).maybeSingle(),
  ]);
  const limit = accountLimit(sub?.plan);
  if ((count ?? 0) >= limit) {
    throw new Error(
      limit === 1
        ? "The Free plan connects 1 LinkedIn account. Upgrade to Pro to connect up to 3."
        : `You've reached your plan's limit of ${limit} connected accounts.`,
    );
  }

  const { error } = await supabaseAdmin.from("social_accounts").insert(row);
  if (error) throw error;
}

// Create-or-find the Supabase user for this email and return a one-time login
// action link plus the resolved user id. generateLink mints a magic link whose
// action_link, when visited, sets the session and redirects to redirectTo.
async function getOrCreateSession(
  email: string,
  metadata: Record<string, unknown>,
  redirectTo: string,
): Promise<{ actionLink: string; userId: string | null }> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  let res = await supabaseAdmin.auth.admin.generateLink({
    type: "magiclink",
    email,
    options: { redirectTo },
  });

  // Brand-new member: no user row yet → create it, then retry.
  if (res.error) {
    const created = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: metadata,
    });
    if (created.error && !/registered|exists|already/i.test(created.error.message)) {
      throw created.error;
    }
    res = await supabaseAdmin.auth.admin.generateLink({
      type: "magiclink",
      email,
      options: { redirectTo },
    });
    if (res.error) throw res.error;
  }

  const actionLink = res.data?.properties?.action_link;
  if (!actionLink) throw new Error("could_not_start_session");
  return { actionLink, userId: res.data?.user?.id ?? null };
}

export const Route = createFileRoute("/api/auth/linkedin/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const settings = (qs: string) =>
          Response.redirect(new URL(`/settings?${qs}`, url.origin), 302);
        const auth = (qs: string) => Response.redirect(new URL(`/auth?${qs}`, url.origin), 302);

        const oauthError = url.searchParams.get("error");
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");

        const lk = await import("@/lib/linkedin.server");

        // We don't yet know if this is a login or a connect, so peek at the state
        // to pick the right error landing page.
        let isLogin = false;
        try {
          const cfgPeek = lk.getLinkedInConfig();
          const subj = state ? await lk.verifyState(state, cfgPeek.stateSecret) : null;
          isLogin = subj === lk.LOGIN_STATE_SUBJECT;
        } catch {
          // fall through to the standard checks below
        }
        const fail = (qs: string) => (isLogin ? auth(qs) : settings(`linkedin=error&${qs}`));

        if (oauthError) {
          const desc = url.searchParams.get("error_description") ?? oauthError;
          return fail(`reason=${encodeURIComponent(desc)}`);
        }
        if (!code || !state) return fail("reason=missing_code");

        try {
          const cfg = lk.getLinkedInConfig();
          const subject = await lk.verifyState(state, cfg.stateSecret);
          if (!subject) return fail("reason=invalid_state");

          const token = await lk.exchangeCode(cfg, code);
          const info = await lk.fetchUserInfo(token.access_token);

          // --- Sign-in with LinkedIn ---
          if (subject === lk.LOGIN_STATE_SUBJECT) {
            if (!info.email) return auth("error=no_email");
            const redirectTo = new URL("/dashboard", url.origin).toString();
            const { actionLink, userId } = await getOrCreateSession(
              info.email,
              { full_name: info.name ?? null, avatar_url: info.picture ?? null },
              redirectTo,
            );
            // Logging in via LinkedIn also wires up posting (w_member_social).
            if (userId) {
              try {
                await persistLinkedInAccount(userId, info, token, lk.LINKEDIN_SCOPE);
              } catch {
                // Non-fatal: the user is still signed in; they can reconnect later.
              }
            }
            return Response.redirect(actionLink, 302);
          }

          // --- Connect account to the existing user ---
          await persistLinkedInAccount(subject, info, token, lk.LINKEDIN_SCOPE, true);
          return settings("linkedin=connected");
        } catch (e) {
          const reason = e instanceof Error ? e.message : "connect_failed";
          return fail(`reason=${encodeURIComponent(reason.slice(0, 200))}`);
        }
      },
    },
  },
});
