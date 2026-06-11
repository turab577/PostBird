// LinkedIn integration — server-only. Must never be imported from client code
// (holds the client secret + signing logic). Import dynamically inside server
// handlers: const lk = await import("@/lib/linkedin.server").
//
// Flow: OpenID Connect for identity (openid profile email) + w_member_social for
// publishing to the authenticated member's feed via the versioned Posts API.

export const LINKEDIN_SCOPE = "openid profile email w_member_social";

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const POSTS_URL = "https://api.linkedin.com/rest/posts";

export interface LinkedInConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  apiVersion: string;
  stateSecret: string;
}

/** Read + validate LinkedIn env. Throws a clear message if anything is missing. */
export function getLinkedInConfig(): LinkedInConfig {
  const clientId = process.env.LINKEDIN_CLIENT_ID;
  const clientSecret = process.env.LINKEDIN_CLIENT_SECRET;
  const redirectUri = process.env.LINKEDIN_REDIRECT_URI;
  // Reuse the service-role key as the HMAC secret if a dedicated one isn't set.
  const stateSecret =
    process.env.LINKEDIN_STATE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  const apiVersion = process.env.LINKEDIN_API_VERSION || "202511";

  const missing = [
    !clientId && "LINKEDIN_CLIENT_ID",
    !clientSecret && "LINKEDIN_CLIENT_SECRET",
    !redirectUri && "LINKEDIN_REDIRECT_URI",
    !stateSecret && "LINKEDIN_STATE_SECRET (or SUPABASE_SERVICE_ROLE_KEY)",
  ].filter(Boolean);
  if (missing.length) {
    throw new Error(`LinkedIn is not configured. Missing env: ${missing.join(", ")}.`);
  }
  return { clientId: clientId!, clientSecret: clientSecret!, redirectUri: redirectUri!, apiVersion, stateSecret };
}

// --- base64url + HMAC (Web Crypto; available in Node 18+ and Vercel) ---

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(secret: string, msg: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return b64url(new Uint8Array(sig));
}

/** Sign a state token that binds the OAuth round-trip to a user, valid ~10 min. */
export async function signState(userId: string, secret: string): Promise<string> {
  const exp = Date.now() + 10 * 60 * 1000;
  const payload = `${userId}.${exp}`;
  const sig = await hmac(secret, payload);
  return `${payload}.${sig}`;
}

/** Verify a state token; returns the userId or null if invalid/expired/tampered. */
export async function verifyState(state: string, secret: string): Promise<string | null> {
  const parts = state.split(".");
  if (parts.length !== 3) return null;
  const [userId, expStr, sig] = parts;
  const expected = await hmac(secret, `${userId}.${expStr}`);
  // Constant-time-ish compare (lengths equal, char-by-char).
  if (sig.length !== expected.length) return null;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ expected.charCodeAt(i);
  if (diff !== 0) return null;
  if (!Number(expStr) || Number(expStr) < Date.now()) return null;
  return userId;
}

// --- OAuth ---

export function buildAuthUrl(cfg: LinkedInConfig, state: string): string {
  const params = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: cfg.redirectUri,
    state,
    scope: LINKEDIN_SCOPE,
  });
  return `${AUTHORIZE_URL}?${params.toString()}`;
}

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  scope?: string;
  refresh_token?: string;
  refresh_token_expires_in?: number;
}

export async function exchangeCode(cfg: LinkedInConfig, code: string): Promise<TokenResponse> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: cfg.redirectUri,
    client_id: cfg.clientId,
    client_secret: cfg.clientSecret,
  });
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LinkedIn token exchange failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (await res.json()) as TokenResponse;
}

export interface LinkedInUserInfo {
  sub: string;
  name?: string;
  email?: string;
  picture?: string;
}

export async function fetchUserInfo(accessToken: string): Promise<LinkedInUserInfo> {
  const res = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LinkedIn userinfo failed (${res.status}): ${text.slice(0, 300)}`);
  }
  return (await res.json()) as LinkedInUserInfo;
}

// --- Publishing ---

// Posts API commentary uses "little text"; these reserved chars must be escaped
// with a backslash to render literally. '#' is intentionally left unescaped so
// hashtags stay clickable.
const RESERVED = /([\\|{}@\[\]()<>~_*])/g;

export function escapeLittleText(s: string): string {
  return s.replace(RESERVED, "\\$1");
}

/** Combine post body + hashtags into a single commentary string. */
export function buildCommentary(content: string, hashtags: string[]): string {
  const body = escapeLittleText(content.trim());
  const tags = (hashtags ?? [])
    .map((h) => (h.startsWith("#") ? h : `#${h}`))
    .map((h) => h.replace(/\s+/g, ""))
    .join(" ");
  return tags ? `${body}\n\n${tags}` : body;
}

/**
 * Publish a post to the member's feed. Returns the created post URN.
 * authorSub is the OpenID `sub` (the member id).
 */
export async function publishMemberPost(opts: {
  cfg: LinkedInConfig;
  accessToken: string;
  authorSub: string;
  commentary: string;
}): Promise<string> {
  const res = await fetch(POSTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${opts.accessToken}`,
      "Content-Type": "application/json",
      "X-Restli-Protocol-Version": "2.0.0",
      "LinkedIn-Version": opts.cfg.apiVersion,
    },
    body: JSON.stringify({
      author: `urn:li:person:${opts.authorSub}`,
      commentary: opts.commentary,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });

  if (res.status === 401) throw new Error("LinkedIn token expired or invalid. Reconnect LinkedIn in Settings.");
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LinkedIn publish failed (${res.status}): ${text.slice(0, 400)}`);
  }
  // The created post URN comes back in a response header.
  return res.headers.get("x-restli-id") || res.headers.get("x-linkedin-id") || "";
}
