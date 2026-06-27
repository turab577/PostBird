// LinkedIn integration — server-only. Must never be imported from client code
// (holds the client secret + signing logic). Import dynamically inside server
// handlers: const lk = await import("@/lib/linkedin.server").
//
// Flow: OpenID Connect for identity (openid profile email) + w_member_social for
// publishing to the authenticated member's feed via the versioned Posts API.

export const LINKEDIN_SCOPE = "openid profile email w_member_social";

// Sentinel "subject" baked into the signed OAuth state when the round-trip is a
// sign-in (no Supabase user yet) rather than connecting an account to an existing
// user. The callback branches on this to mint a session instead of binding.
export const LOGIN_STATE_SUBJECT = "__postbird_login__";

const AUTHORIZE_URL = "https://www.linkedin.com/oauth/v2/authorization";
const TOKEN_URL = "https://www.linkedin.com/oauth/v2/accessToken";
const USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const POSTS_URL = "https://api.linkedin.com/rest/posts";
const IMAGES_URL = "https://api.linkedin.com/rest/images";
const DOCUMENTS_URL = "https://api.linkedin.com/rest/documents";
const VIDEOS_URL = "https://api.linkedin.com/rest/videos";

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
  return {
    clientId: clientId!,
    clientSecret: clientSecret!,
    redirectUri: redirectUri!,
    apiVersion,
    stateSecret,
  };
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
const RESERVED = /([\\|{}@[\]()<>~_*])/g;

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

// --- Media (images + documents + video) ---

export type MediaKind = "image" | "document" | "video";

export interface MediaItem {
  url: string; // public URL (e.g. Supabase Storage)
  kind: MediaKind;
  title?: string; // alt text (image) / display title (document/video)
}

/** Infer whether a URL points to an image, document, or video from its extension. */
export function classifyMedia(url: string): MediaKind {
  const clean = url.split("?")[0].toLowerCase();
  if (/\.(pdf|docx?|pptx?)$/.test(clean)) return "document";
  if (/\.(mp4|mov|webm|m4v)$/.test(clean)) return "video";
  return "image";
}

const linkedInHeaders = (cfg: LinkedInConfig, accessToken: string) => ({
  Authorization: `Bearer ${accessToken}`,
  "Content-Type": "application/json",
  "X-Restli-Protocol-Version": "2.0.0",
  "LinkedIn-Version": cfg.apiVersion,
});

/** Download the bytes of a public media URL. */
async function fetchBytes(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok)
    throw new Error(`Could not download media (${res.status}) from ${url.slice(0, 120)}`);
  return res.arrayBuffer();
}

/**
 * Two-step asset upload: initialize to get an upload URL + asset URN, then PUT
 * the raw bytes. Works for both /rest/images and /rest/documents — they share
 * the same initialize/upload shape, differing only in the response field name.
 */
async function uploadAsset(
  opts: { cfg: LinkedInConfig; accessToken: string; ownerUrn: string },
  endpoint: string,
  assetField: "image" | "document",
  bytes: ArrayBuffer,
): Promise<string> {
  const init = await fetch(`${endpoint}?action=initializeUpload`, {
    method: "POST",
    headers: linkedInHeaders(opts.cfg, opts.accessToken),
    body: JSON.stringify({ initializeUploadRequest: { owner: opts.ownerUrn } }),
  });
  if (!init.ok) {
    const text = await init.text();
    throw new Error(`LinkedIn ${assetField} init failed (${init.status}): ${text.slice(0, 300)}`);
  }
  const initJson = (await init.json()) as {
    value?: { uploadUrl?: string; image?: string; document?: string };
  };
  const uploadUrl = initJson.value?.uploadUrl;
  const urn = initJson.value?.[assetField];
  if (!uploadUrl || !urn)
    throw new Error(`LinkedIn ${assetField} init returned no upload URL/URN.`);

  const put = await fetch(uploadUrl, {
    method: "PUT",
    headers: { Authorization: `Bearer ${opts.accessToken}` },
    body: bytes,
  });
  if (!put.ok && put.status !== 201) {
    const text = await put.text();
    throw new Error(
      `LinkedIn ${assetField} byte upload failed (${put.status}): ${text.slice(0, 300)}`,
    );
  }
  return urn;
}

/**
 * Video upload is a 3-step multipart flow (different from images/documents):
 * initializeUpload → PUT each byte-range part (collecting ETags) → finalizeUpload.
 * Returns the created video URN.
 */
async function uploadVideo(
  opts: { cfg: LinkedInConfig; accessToken: string; ownerUrn: string },
  bytes: ArrayBuffer,
): Promise<string> {
  const init = await fetch(`${VIDEOS_URL}?action=initializeUpload`, {
    method: "POST",
    headers: linkedInHeaders(opts.cfg, opts.accessToken),
    body: JSON.stringify({
      initializeUploadRequest: {
        owner: opts.ownerUrn,
        fileSizeBytes: bytes.byteLength,
        uploadCaptions: false,
        uploadThumbnail: false,
      },
    }),
  });
  if (!init.ok) {
    const text = await init.text();
    throw new Error(`LinkedIn video init failed (${init.status}): ${text.slice(0, 300)}`);
  }
  const initJson = (await init.json()) as {
    value?: {
      video?: string;
      uploadToken?: string;
      uploadInstructions?: Array<{ uploadUrl: string; firstByte: number; lastByte: number }>;
    };
  };
  const videoUrn = initJson.value?.video;
  const instructions = initJson.value?.uploadInstructions ?? [];
  const uploadToken = initJson.value?.uploadToken ?? "";
  if (!videoUrn || instructions.length === 0)
    throw new Error("LinkedIn video init returned no URN/upload instructions.");

  const partIds: string[] = [];
  for (const inst of instructions) {
    const part = bytes.slice(inst.firstByte, inst.lastByte + 1);
    const put = await fetch(inst.uploadUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${opts.accessToken}`,
        "Content-Type": "application/octet-stream",
      },
      body: part,
    });
    if (!put.ok && put.status !== 201) {
      const text = await put.text();
      throw new Error(`LinkedIn video part upload failed (${put.status}): ${text.slice(0, 300)}`);
    }
    const etag = put.headers.get("etag");
    if (!etag) throw new Error("LinkedIn video part upload returned no ETag.");
    partIds.push(etag);
  }

  const fin = await fetch(`${VIDEOS_URL}?action=finalizeUpload`, {
    method: "POST",
    headers: linkedInHeaders(opts.cfg, opts.accessToken),
    body: JSON.stringify({
      finalizeUploadRequest: { video: videoUrn, uploadToken, uploadedPartIds: partIds },
    }),
  });
  if (!fin.ok) {
    const text = await fin.text();
    throw new Error(`LinkedIn video finalize failed (${fin.status}): ${text.slice(0, 300)}`);
  }
  return videoUrn;
}

/** Upload every media item and return the created asset URNs (order preserved). */
async function uploadMedia(
  opts: { cfg: LinkedInConfig; accessToken: string; ownerUrn: string },
  media: MediaItem[],
): Promise<Array<{ urn: string; kind: MediaKind; title?: string }>> {
  const out: Array<{ urn: string; kind: MediaKind; title?: string }> = [];
  for (const m of media) {
    const bytes = await fetchBytes(m.url);
    let urn: string;
    if (m.kind === "video") urn = await uploadVideo(opts, bytes);
    else if (m.kind === "document") urn = await uploadAsset(opts, DOCUMENTS_URL, "document", bytes);
    else urn = await uploadAsset(opts, IMAGES_URL, "image", bytes);
    out.push({ urn, kind: m.kind, title: m.title });
  }
  return out;
}

/**
 * Build the Posts API `content` block from uploaded assets.
 * - 1 asset           → { media: { id, title } }
 * - 2+ images         → { multiImage: { images: [...] } }
 * - mixed/multi-doc   → falls back to the first asset (LinkedIn allows only one document per post)
 */
function buildMediaContent(assets: Array<{ urn: string; kind: MediaKind; title?: string }>) {
  if (assets.length === 0) return undefined;
  const allImages = assets.every((a) => a.kind === "image");
  if (assets.length > 1 && allImages) {
    return {
      multiImage: { images: assets.map((a) => ({ id: a.urn, altText: a.title || "image" })) },
    };
  }
  const first = assets[0];
  return {
    media:
      first.kind === "image"
        ? { id: first.urn, altText: first.title || "image" }
        : { id: first.urn, title: first.title || first.kind },
  };
}

/**
 * Publish a post to the member's feed. Returns the created post URN.
 * authorSub is the OpenID `sub` (the member id). Pass `media` to attach
 * images/documents — they are uploaded to LinkedIn first, then referenced.
 */
export async function publishMemberPost(opts: {
  cfg: LinkedInConfig;
  accessToken: string;
  authorSub: string;
  commentary: string;
  media?: MediaItem[];
}): Promise<string> {
  const ownerUrn = `urn:li:person:${opts.authorSub}`;

  let content: Record<string, unknown> | undefined;
  if (opts.media && opts.media.length > 0) {
    const assets = await uploadMedia(
      { cfg: opts.cfg, accessToken: opts.accessToken, ownerUrn },
      opts.media,
    );
    content = buildMediaContent(assets);
  }

  const res = await fetch(POSTS_URL, {
    method: "POST",
    headers: linkedInHeaders(opts.cfg, opts.accessToken),
    body: JSON.stringify({
      author: ownerUrn,
      commentary: opts.commentary,
      visibility: "PUBLIC",
      distribution: {
        feedDistribution: "MAIN_FEED",
        targetEntities: [],
        thirdPartyDistributionChannels: [],
      },
      ...(content ? { content } : {}),
      lifecycleState: "PUBLISHED",
      isReshareDisabledByAuthor: false,
    }),
  });

  if (res.status === 401)
    throw new Error("LinkedIn token expired or invalid. Reconnect LinkedIn in Settings.");
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`LinkedIn publish failed (${res.status}): ${text.slice(0, 400)}`);
  }
  // The created post URN comes back in a response header.
  return res.headers.get("x-restli-id") || res.headers.get("x-linkedin-id") || "";
}

/** Map stored media URLs to MediaItem[] (used by the publish pipeline). */
export function mediaFromUrls(urls: string[] | null | undefined): MediaItem[] {
  return (urls ?? [])
    .filter((u) => typeof u === "string" && u.length > 0)
    .map((url) => ({ url, kind: classifyMedia(url) }));
}
