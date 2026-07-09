// Multi-provider AI image gateway. Server-only — never import from client code.
// Read keys inside server handlers, not at module scope (env binds per-request).
//
// Mirrors ai-gateway.server.ts (text): each provider is retried on transient
// errors (429 / 5xx / network), and if a provider is exhausted we fall through
// to the next configured provider (Together → Cloudflare → Hugging Face →
// Pollinations → Gemini).
//
// FREE tiers (Together, Cloudflare, Hugging Face, Pollinations) run first.
// Pollinations needs no API key at all, so image generation works out of the box
// with zero configuration. Gemini's image model is BILLED (a free key 429s), so
// it's placed last and only helps if its key's project has billing enabled.

export type ImageSize = "square" | "portrait" | "landscape";

export interface GeneratedImage {
  bytes: ArrayBuffer;
  contentType: string; // image/png | image/jpeg | image/webp
  model: string; // "together:FLUX.1-schnell-Free" — for logging
}

// width/height per aspect. Kept ≤1024 so the free FLUX-schnell tiers accept it.
function dims(size: ImageSize): { width: number; height: number } {
  if (size === "portrait") return { width: 768, height: 1024 };
  if (size === "landscape") return { width: 1024, height: 768 };
  return { width: 1024, height: 1024 };
}

interface ImageProvider {
  id: string;
  run: (prompt: string, size: ImageSize) => Promise<GeneratedImage>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True for failures worth retrying / rolling over: rate-limit, server, network. */
class TransientError extends Error {}

function b64ToBytes(b64: string): ArrayBuffer {
  const b = Buffer.from(b64, "base64");
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
}

// --- provider registry -----------------------------------------------------
// Each factory returns null when its key isn't set, so it's skipped entirely.

function buildProviders(): ImageProvider[] {
  // Free tiers first. Pollinations (no key) is the reliable default; gemini is
  // LAST because its image model (gemini-2.5-flash-image) is billed, not free —
  // a free key just returns 429 — so it's only worth trying if a paid key exists.
  const order = (
    process.env.AI_IMAGE_PROVIDER_ORDER || "together,cloudflare,huggingface,pollinations,gemini"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const registry: Record<string, () => ImageProvider | null> = {
    // Together AI — free FLUX.1-schnell model. Returns b64_json.
    together: () =>
      process.env.TOGETHER_API_KEY
        ? {
            id: "together",
            run: async (prompt, size) => {
              const { width, height } = dims(size);
              const model =
                process.env.TOGETHER_IMAGE_MODEL?.trim() || "black-forest-labs/FLUX.1-schnell-Free";
              const res = await fetch("https://api.together.xyz/v1/images/generations", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${process.env.TOGETHER_API_KEY}`,
                },
                body: JSON.stringify({ model, prompt, width, height, n: 1, steps: 4 }),
              });
              await throwForStatus(res);
              const data = (await res.json()) as {
                data?: Array<{ b64_json?: string; url?: string }>;
              };
              const item = data.data?.[0];
              if (item?.b64_json)
                return {
                  bytes: b64ToBytes(item.b64_json),
                  contentType: "image/png",
                  model: `together:${model}`,
                };
              if (item?.url) return fetchImage(item.url, `together:${model}`);
              throw new TransientError("together: empty response");
            },
          }
        : null,

    // Hugging Face Inference API — free FLUX.1-schnell. Returns raw image bytes.
    huggingface: () =>
      process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY
        ? {
            id: "huggingface",
            run: async (prompt) => {
              const key = process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY;
              const model =
                process.env.HF_IMAGE_MODEL?.trim() || "black-forest-labs/FLUX.1-schnell";
              const res = await fetch(`https://api-inference.huggingface.co/models/${model}`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "image/png",
                  Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify({ inputs: prompt }),
              });
              await throwForStatus(res);
              const ct = res.headers.get("content-type") || "image/png";
              if (!ct.startsWith("image/")) {
                // HF returns JSON when the model is warming up (503) or errored.
                const t = await res.text().catch(() => "");
                throw new TransientError(`huggingface: ${t.slice(0, 150)}`);
              }
              return {
                bytes: await res.arrayBuffer(),
                contentType: ct,
                model: `huggingface:${model}`,
              };
            },
          }
        : null,

    // Cloudflare Workers AI — free tier (flux-1-schnell). Returns b64 jpeg.
    cloudflare: () =>
      process.env.CF_ACCOUNT_ID && process.env.CF_API_TOKEN
        ? {
            id: "cloudflare",
            run: async (prompt) => {
              const model =
                process.env.CF_IMAGE_MODEL?.trim() || "@cf/black-forest-labs/flux-1-schnell";
              const url = `https://api.cloudflare.com/client/v4/accounts/${process.env.CF_ACCOUNT_ID}/ai/run/${model}`;
              const res = await fetch(url, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${process.env.CF_API_TOKEN}`,
                },
                body: JSON.stringify({ prompt, steps: 4 }),
              });
              await throwForStatus(res);
              const data = (await res.json()) as { result?: { image?: string }; success?: boolean };
              const b64 = data.result?.image;
              if (!b64) throw new TransientError("cloudflare: empty response");
              return {
                bytes: b64ToBytes(b64),
                contentType: "image/jpeg",
                model: `cloudflare:${model}`,
              };
            },
          }
        : null,

    // Google Gemini — native image generation ("nano banana"). NOTE: this model
    // is BILLED, not in the free tier (a free key returns 429). Reuses
    // GEMINI_API_KEY; only effective if that key's project has billing enabled.
    gemini: () =>
      process.env.GEMINI_API_KEY
        ? {
            id: "gemini",
            run: async (prompt) => {
              const model = process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-2.5-flash-image";
              const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
              const res = await fetch(url, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  contents: [{ role: "user", parts: [{ text: prompt }] }],
                  generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
                }),
              });
              await throwForStatus(res);
              const data = (await res.json()) as {
                candidates?: Array<{
                  content?: {
                    parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
                  };
                }>;
              };
              const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
              const inline = part?.inlineData;
              if (!inline?.data) throw new TransientError("gemini: no image in response");
              return {
                bytes: b64ToBytes(inline.data),
                contentType: inline.mimeType || "image/png",
                model: `gemini:${model}`,
              };
            },
          }
        : null,

    // Pollinations — completely free, NO API key. The guaranteed fallback so
    // image generation works even with nothing else configured. We push it hard
    // for quality: FLUX model, LLM prompt enhancement, and a bigger render.
    pollinations: () => ({
      id: "pollinations",
      run: async (prompt, size) => {
        // ~1MP, FLUX-friendly aspect ratios. Big enough to look crisp without
        // tripping the no-key tier's throttling on very large renders.
        const hi =
          size === "portrait"
            ? { width: 832, height: 1216 }
            : size === "landscape"
              ? { width: 1216, height: 832 }
              : { width: 1024, height: 1024 };
        const model = process.env.POLLINATIONS_MODEL?.trim() || "flux";
        const qs = new URLSearchParams({
          width: String(hi.width),
          height: String(hi.height),
          nologo: "true",
          enhance: "true", // LLM expands the prompt → markedly better composition/detail
          model,
          seed: String(Math.floor(Math.random() * 1_000_000_000)), // fresh image each run
        });
        const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${qs}`;
        const headers: Record<string, string> = {};
        if (process.env.POLLINATIONS_API_KEY)
          headers.Authorization = `Bearer ${process.env.POLLINATIONS_API_KEY}`;
        const res = await fetch(url, { headers });
        await throwForStatus(res);
        const ct = res.headers.get("content-type") || "image/jpeg";
        if (!ct.startsWith("image/")) {
          const t = await res.text().catch(() => "");
          throw new TransientError(`pollinations: ${t.slice(0, 150)}`);
        }
        return { bytes: await res.arrayBuffer(), contentType: ct, model: `pollinations:${model}` };
      },
    }),
  };

  const out: ImageProvider[] = [];
  for (const id of order) {
    const p = registry[id]?.();
    if (p) out.push(p);
  }
  return out;
}

/** Fetch an image URL into bytes (for providers that return a hosted URL). */
async function fetchImage(url: string, model: string): Promise<GeneratedImage> {
  const res = await fetch(url);
  await throwForStatus(res);
  const ct = res.headers.get("content-type") || "image/png";
  return { bytes: await res.arrayBuffer(), contentType: ct, model };
}

/** Classify HTTP status: 429/5xx → transient (retry/rollover); 4xx → permanent. */
async function throwForStatus(res: Response): Promise<void> {
  if (res.ok) return;
  if (res.status === 429 || res.status >= 500) {
    const t = await res.text().catch(() => "");
    throw new TransientError(`${res.status}: ${t.slice(0, 150)}`);
  }
  const t = await res.text().catch(() => "");
  throw new Error(`${res.status}: ${t.slice(0, 150)}`);
}

/** Run one provider, retrying transient failures with backoff. */
async function callProvider(
  p: ImageProvider,
  prompt: string,
  size: ImageSize,
): Promise<GeneratedImage> {
  // A few extra attempts: the free (no-key) tiers frequently return a transient
  // "queue full" that clears within seconds.
  const backoffs = [1000, 2500, 5000]; // ms before retries 2–4
  let lastErr: Error = new Error("request failed");
  for (let attempt = 0; attempt <= backoffs.length; attempt++) {
    try {
      return await p.run(prompt, size);
    } catch (e) {
      if (e instanceof TransientError || isNetworkError(e)) {
        lastErr = e instanceof Error ? e : new Error(String(e));
        if (attempt < backoffs.length) await sleep(backoffs[attempt]);
        continue;
      }
      throw e instanceof Error ? e : new Error(String(e)); // permanent → roll over
    }
  }
  throw lastErr;
}

function isNetworkError(e: unknown): boolean {
  return (
    e instanceof TypeError || (e instanceof Error && /fetch failed|network|ECONN/i.test(e.message))
  );
}

/**
 * Generate an image, transparently failing over across free providers.
 * Returns raw bytes + contentType + a `model` label for logging.
 */
export async function generateImageBytes(opts: {
  prompt: string;
  size?: ImageSize;
}): Promise<GeneratedImage> {
  const providers = buildProviders();
  if (providers.length === 0) {
    // Should never happen — pollinations is always registered.
    throw new Error("No image providers configured.");
  }
  const size = opts.size ?? "square";
  const errors: string[] = [];
  for (const p of providers) {
    try {
      return await callProvider(p, opts.prompt, size);
    } catch (e) {
      errors.push(`${p.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(`All image providers failed. ${errors.join(" | ")}`);
}
