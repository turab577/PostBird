// Google Gemini helper (AI Studio free tier) via its OpenAI-compatible endpoint.
// Server-only — must never be imported from client code.
// Read the API key inside server function handlers, not at module scope
// (Cloudflare binds env per-request; module-scope reads resolve undefined).

const GEMINI_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** Resolve the active model name (env override → default). Used for DB logging too. */
export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

export async function callGateway(opts: {
  apiKey: string;
  model?: string;
  messages: ChatMessage[];
  temperature?: number;
  responseFormat?: "json_object";
}): Promise<string> {
  const body: Record<string, unknown> = {
    model: opts.model ?? getGeminiModel(),
    messages: opts.messages,
  };
  if (opts.temperature !== undefined) body.temperature = opts.temperature;
  if (opts.responseFormat) body.response_format = { type: opts.responseFormat };

  const res = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (res.status === 429)
    throw new Error("AI rate limit reached (Gemini free tier). Try again in a moment.");
  if (res.status === 401 || res.status === 403)
    throw new Error("Invalid or missing GEMINI_API_KEY.");
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? "";
}
