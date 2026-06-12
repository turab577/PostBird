// Multi-provider AI chat gateway. Server-only — never import from client code.
// Read keys inside server handlers, not at module scope (env binds per-request).
//
// Resilience: each provider is retried on transient errors (429 / 5xx), and if a
// provider is exhausted we fall through to the next configured provider. So a
// Gemini 503 ("high demand") automatically rolls over to Groq → OpenRouter → …
// All endpoints below speak the OpenAI /chat/completions schema, so one code path
// handles every provider.

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Back-compat: the configured Gemini model name (still used for labels). */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

interface Provider {
  id: string;
  url: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
}

// Build the list of providers that actually have a key set, in fallback order.
// Override order with AI_PROVIDER_ORDER="groq,gemini,...".
function buildProviders(): Provider[] {
  const order = (process.env.AI_PROVIDER_ORDER || "gemini,groq,openrouter,mistral,openai")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const registry: Record<string, () => Provider | null> = {
    gemini: () =>
      process.env.GEMINI_API_KEY
        ? {
            id: "gemini",
            url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",
            apiKey: process.env.GEMINI_API_KEY,
            model: process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
          }
        : null,
    groq: () =>
      process.env.GROQ_API_KEY
        ? {
            id: "groq",
            url: "https://api.groq.com/openai/v1/chat/completions",
            apiKey: process.env.GROQ_API_KEY,
            model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
          }
        : null,
    openrouter: () =>
      process.env.OPENROUTER_API_KEY
        ? {
            id: "openrouter",
            url: "https://openrouter.ai/api/v1/chat/completions",
            apiKey: process.env.OPENROUTER_API_KEY,
            model: process.env.OPENROUTER_MODEL?.trim() || "meta-llama/llama-3.3-70b-instruct:free",
            extraHeaders: {
              "HTTP-Referer": process.env.PUBLIC_APP_URL || "https://post-bird-lemon.vercel.app",
              "X-Title": "Postbird",
            },
          }
        : null,
    mistral: () =>
      process.env.MISTRAL_API_KEY
        ? {
            id: "mistral",
            url: "https://api.mistral.ai/v1/chat/completions",
            apiKey: process.env.MISTRAL_API_KEY,
            model: process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest",
          }
        : null,
    openai: () =>
      process.env.OPENAI_API_KEY
        ? {
            id: "openai",
            url: "https://api.openai.com/v1/chat/completions",
            apiKey: process.env.OPENAI_API_KEY,
            model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
          }
        : null,
  };

  const out: Provider[] = [];
  for (const id of order) {
    const make = registry[id];
    const p = make?.();
    if (p) out.push(p);
  }
  return out;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Call one provider, retrying transient (429/5xx/network) failures with backoff. */
async function callProvider(
  p: Provider,
  opts: { messages: ChatMessage[]; temperature?: number; responseFormat?: "json_object" },
): Promise<string> {
  const body: Record<string, unknown> = { model: p.model, messages: opts.messages };
  if (opts.temperature !== undefined) body.temperature = opts.temperature;
  if (opts.responseFormat) body.response_format = { type: opts.responseFormat };

  const backoffs = [700, 1800]; // ms before retry 2 and 3
  let lastErr: Error = new Error("request failed");

  for (let attempt = 0; attempt <= backoffs.length; attempt++) {
    let res: Response;
    try {
      res = await fetch(p.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${p.apiKey}`,
          ...(p.extraHeaders ?? {}),
        },
        body: JSON.stringify(body),
      });
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
      if (attempt < backoffs.length) await sleep(backoffs[attempt]);
      continue; // network error → transient
    }

    if (res.ok) {
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content ?? "";
      if (!content) throw new Error("empty response");
      return content;
    }

    // Permanent failures → don't retry, fall through to the next provider.
    if (res.status === 401 || res.status === 403) throw new Error(`auth failed (${res.status})`);
    if (res.status === 400) {
      const t = await res.text().catch(() => "");
      throw new Error(`bad request (400): ${t.slice(0, 150)}`);
    }

    // 429 + 5xx are transient (e.g. Gemini 503 "high demand").
    const t = await res.text().catch(() => "");
    lastErr = new Error(`${res.status}: ${t.slice(0, 150)}`);
    if (attempt < backoffs.length) await sleep(backoffs[attempt]);
  }
  throw lastErr;
}

/**
 * Generate a chat completion, transparently failing over across providers.
 * Returns the text plus a `model` label ("groq:llama-3.3-70b-versatile") for logging.
 */
export async function callGateway(opts: {
  messages: ChatMessage[];
  temperature?: number;
  responseFormat?: "json_object";
}): Promise<{ content: string; model: string }> {
  const providers = buildProviders();
  if (providers.length === 0) {
    throw new Error(
      "AI is not configured. Set at least one provider key: GEMINI_API_KEY, GROQ_API_KEY, OPENROUTER_API_KEY, MISTRAL_API_KEY, or OPENAI_API_KEY.",
    );
  }

  const errors: string[] = [];
  for (const p of providers) {
    try {
      const content = await callProvider(p, opts);
      return { content, model: `${p.id}:${p.model}` };
    } catch (e) {
      errors.push(`${p.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(`All AI providers failed. ${errors.join(" | ")}`);
}
