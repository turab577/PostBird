import { createFileRoute } from "@tanstack/react-router";
import { callGateway } from "@/lib/ai-gateway.server";

type DuePost = {
  id: string;
  user_id: string;
  content: string;
  hashtags: string[];
  auto_topic: string | null;
  auto_tone: string | null;
  auto_audience: string | null;
  auto_length: string | null;
};

function buildPrompt(p: { topic: string; tone: string; audience: string; length: string }) {
  const lengthMap: Record<string, string> = {
    short: "80-120 words",
    medium: "150-220 words",
    long: "250-350 words",
  };
  return `You are a senior LinkedIn ghostwriter for a ${p.audience} audience.

Write ONE high-quality LinkedIn post about: "${p.topic}".

Requirements:
- Tone: ${p.tone.replace("-", " ")}.
- Length: ${lengthMap[p.length] ?? lengthMap.medium}.
- Open with a strong hook on its own line.
- Use short paragraphs (1-3 lines). No emojis unless tone is "friendly".
- End with a single thoughtful question or call to action.
- Provide 4-6 relevant hashtags.

Return STRICT JSON only, no markdown fences:
{"content": "<post body with \\n line breaks>", "hashtags": ["#Tag1", "#Tag2", ...]}`;
}

function parseGenerated(raw: string): { content: string; hashtags: string[] } {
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

export const Route = createFileRoute("/api/public/hooks/publish-due")({
  server: {
    handlers: {
      POST: async () => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const nowIso = new Date().toISOString();
        const { data: due, error } = await supabaseAdmin
          .from("posts")
          .select("id,user_id,content,hashtags,auto_topic,auto_tone,auto_audience,auto_length")
          .eq("status", "scheduled")
          .lte("scheduled_at", nowIso)
          .limit(25);

        if (error) {
          return Response.json({ ok: false, error: error.message }, { status: 500 });
        }

        const results: Array<{ id: string; status: string; message?: string }> = [];
        const apiKey = process.env.GEMINI_API_KEY;

        for (const post of (due ?? []) as DuePost[]) {
          try {
            // Lock the row
            await supabaseAdmin
              .from("posts")
              .update({ status: "publishing" })
              .eq("id", post.id);

            let content = post.content;
            let hashtags = post.hashtags ?? [];

            if ((!content || content.trim().length === 0) && post.auto_topic) {
              if (!apiKey) throw new Error("GEMINI_API_KEY missing");
              const raw = await callGateway({
                apiKey,
                messages: [
                  { role: "system", content: "You are an expert LinkedIn content writer. Always respond with strict JSON." },
                  {
                    role: "user",
                    content: buildPrompt({
                      topic: post.auto_topic,
                      tone: post.auto_tone ?? "professional",
                      audience: post.auto_audience ?? "general",
                      length: post.auto_length ?? "medium",
                    }),
                  },
                ],
                responseFormat: "json_object",
                temperature: 0.85,
              });
              const parsed = parseGenerated(raw);
              content = parsed.content;
              hashtags = parsed.hashtags.length ? parsed.hashtags : hashtags;
            }

            // -- Real LinkedIn publish would go here using user's social_accounts.access_token --
            const fakeId = `stub_${Date.now()}_${post.id.slice(0, 6)}`;

            await supabaseAdmin
              .from("posts")
              .update({
                content,
                hashtags,
                status: "published",
                published_at: new Date().toISOString(),
                platform_post_id: fakeId,
                ai_generated: !!post.auto_topic,
              })
              .eq("id", post.id);

            await supabaseAdmin.from("publishing_logs").insert({
              post_id: post.id,
              user_id: post.user_id,
              status: "published",
              message: post.auto_topic
                ? "Auto-generated and published (stub LinkedIn)."
                : "Published (stub LinkedIn).",
            });

            results.push({ id: post.id, status: "published" });
          } catch (e) {
            const msg = e instanceof Error ? e.message : String(e);
            await supabaseAdmin
              .from("posts")
              .update({ status: "failed", error_message: msg })
              .eq("id", post.id);
            await supabaseAdmin.from("publishing_logs").insert({
              post_id: post.id,
              user_id: post.user_id,
              status: "failed",
              message: msg.slice(0, 500),
            });
            results.push({ id: post.id, status: "failed", message: msg });
          }
        }

        return Response.json({ ok: true, processed: results.length, results });
      },
    },
  },
});
