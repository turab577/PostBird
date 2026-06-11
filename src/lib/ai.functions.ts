import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const GenerateInput = z.object({
  topic: z.string().min(2).max(500),
  tone: z.enum(["professional", "thought-leadership", "educational", "friendly", "corporate"]).default("professional"),
  length: z.enum(["short", "medium", "long"]).default("medium"),
  audience: z.enum(["developers", "recruiters", "founders", "marketers", "general"]).default("general"),
});

const PlanInput = z.object({
  topics: z.record(z.string(), z.string().max(500)),
  tone: z.string().optional(),
});

type GeneratedPost = {
  content: string;
  hashtags: string[];
};

function buildPrompt(input: z.infer<typeof GenerateInput>) {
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

function parseGenerated(raw: string): GeneratedPost {
  const trimmed = raw.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "");
  try {
    const json = JSON.parse(trimmed) as { content?: string; hashtags?: string[] };
    return {
      content: String(json.content ?? "").trim(),
      hashtags: Array.isArray(json.hashtags) ? json.hashtags.filter((h) => typeof h === "string") : [],
    };
  } catch {
    return { content: trimmed, hashtags: [] };
  }
}

export const generatePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => GenerateInput.parse(data))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("AI is not configured. Set GEMINI_API_KEY.");
    const { callGateway, getGeminiModel } = await import("./ai-gateway.server");

    const raw = await callGateway({
      apiKey,
      messages: [
        { role: "system", content: "You are an expert LinkedIn content writer. Always respond with strict JSON." },
        { role: "user", content: buildPrompt(data) },
      ],
      responseFormat: "json_object",
      temperature: 0.8,
    });
    const result = parseGenerated(raw);

    await context.supabase.from("ai_generations").insert({
      user_id: context.userId,
      topic: data.topic,
      tone: data.tone,
      length: data.length,
      audience: data.audience,
      generated_content: result.content,
      hashtags: result.hashtags,
      model: getGeminiModel(),
    });

    return result;
  });

export const generateWeeklyPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PlanInput.parse(data))
  .handler(async ({ data, context }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("AI is not configured. Set GEMINI_API_KEY.");
    const { callGateway, getGeminiModel } = await import("./ai-gateway.server");

    const entries = Object.entries(data.topics).filter(([, v]) => v && v.trim().length > 0);
    const results: Record<string, GeneratedPost> = {};

    for (const [day, topic] of entries) {
      const raw = await callGateway({
        apiKey,
        messages: [
          { role: "system", content: "You are an expert LinkedIn content writer. Always respond with strict JSON." },
          {
            role: "user",
            content: buildPrompt({
              topic,
              tone: (data.tone as never) ?? "professional",
              length: "medium",
              audience: "general",
            }),
          },
        ],
        responseFormat: "json_object",
        temperature: 0.85,
      });
      const parsed = parseGenerated(raw);
      results[day] = parsed;
      await context.supabase.from("ai_generations").insert({
        user_id: context.userId,
        topic,
        tone: data.tone ?? "professional",
        length: "medium",
        audience: "general",
        generated_content: parsed.content,
        hashtags: parsed.hashtags,
        model: getGeminiModel(),
      });
    }

    return results;
  });
