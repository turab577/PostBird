import { z } from "zod";

// Shared LinkedIn-post generation used by both the manual generator
// (ai.functions.ts) and the Auto Loop preview (loops.functions.ts) so a preview
// draft is identical to what a live loop would actually publish.

export const PostToneEnum = z.enum([
  "professional",
  "thought-leadership",
  "educational",
  "friendly",
  "corporate",
]);
export const PostLengthEnum = z.enum(["short", "medium", "long"]);
export const PostAudienceEnum = z.enum([
  "developers",
  "recruiters",
  "founders",
  "marketers",
  "general",
]);

export type PostTone = z.infer<typeof PostToneEnum>;
export type PostLength = z.infer<typeof PostLengthEnum>;
export type PostAudience = z.infer<typeof PostAudienceEnum>;

export const PostGenInput = z.object({
  topic: z.string().min(2).max(500),
  tone: PostToneEnum.default("professional"),
  length: PostLengthEnum.default("medium"),
  audience: PostAudienceEnum.default("general"),
});
export type PostGenInput = z.infer<typeof PostGenInput>;

export type GeneratedPost = { content: string; hashtags: string[] };

/** Best-effort coercion of loosely-typed loop params to the accepted enums. */
export function coercePostParams(p: {
  tone?: string | null;
  length?: string | null;
  audience?: string | null;
}): { tone: PostTone; length: PostLength; audience: PostAudience } {
  return {
    tone: PostToneEnum.safeParse(p.tone).success ? (p.tone as PostTone) : "professional",
    length: PostLengthEnum.safeParse(p.length).success ? (p.length as PostLength) : "medium",
    audience: PostAudienceEnum.safeParse(p.audience).success
      ? (p.audience as PostAudience)
      : "general",
  };
}

export function buildPostPrompt(input: PostGenInput) {
  const lengthMap = { short: "80-120 words", medium: "150-220 words", long: "250-350 words" };
  return `You are a senior LinkedIn ghostwriter for a ${input.audience} audience.

Write ONE high-quality LinkedIn post about: "${input.topic}".

Requirements:
- Tone: ${input.tone.replace("-", " ")}.
- Length: ${lengthMap[input.length]}.
- Open with a strong hook on its own line.
- Use short paragraphs (1-3 lines). No emojis unless tone is "friendly".
- End with a single thoughtful question or call to action.
- Provide 4-6 relevant hashtags.

Return STRICT JSON only, no markdown fences:
{"content": "<post body with \\n line breaks>", "hashtags": ["#Tag1", "#Tag2", ...]}`;
}

export function parseGeneratedPost(raw: string): GeneratedPost {
  const trimmed = raw
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "");
  try {
    const json = JSON.parse(trimmed) as { content?: string; hashtags?: string[] };
    return {
      content: String(json.content ?? "").trim(),
      hashtags: Array.isArray(json.hashtags)
        ? json.hashtags.filter((h) => typeof h === "string")
        : [],
    };
  } catch {
    return { content: trimmed, hashtags: [] };
  }
}

/** Generate a single post via the AI gateway. No DB side effects — callers own
 *  metering and persistence. */
export async function generateOnePost(
  input: PostGenInput,
): Promise<GeneratedPost & { model: string }> {
  const { callGateway } = await import("./ai-gateway.server");
  const { content: raw, model } = await callGateway({
    messages: [
      {
        role: "system",
        content: "You are an expert LinkedIn content writer. Always respond with strict JSON.",
      },
      { role: "user", content: buildPostPrompt(input) },
    ],
    responseFormat: "json_object",
    temperature: 0.8,
  });
  return { ...parseGeneratedPost(raw), model };
}
