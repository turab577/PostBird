// Shared server-only helpers for AI image generation + storage. Used by both
// the auth'd server fn (ai-image.functions.ts, user's Supabase client) and the
// publish cron (publish-due.ts, service-role client). Never import from client.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { ImageSize } from "./ai-image-gateway.server";

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

// Appended to every image prompt so the model stays premium and, crucially,
// never tries to render words (garbled fake text is what makes AI images look
// cheap). Kept separate so both the LLM-crafted and fallback prompts share it.
const IMAGE_STYLE_SUFFIX =
  "Photorealistic, authentic editorial photograph, natural lighting, sharp focus, fine detail, " +
  "professional magazine quality, tasteful filmic color, natural realistic anatomy. " +
  "Face not the focal point, no deformed or distorted faces or hands. " +
  "Not AI stock art, no sci-fi holograms, no glowing UI, no futuristic neon, no abstract particles. " +
  "No text, no letters, no words, no numbers, no captions, no readable labels, no watermark, no logos.";

/**
 * Fallback prompt when the LLM prompt-writer is unavailable: a grounded,
 * authentic professional photo related to the theme. Less tailored than
 * {@link craftImagePrompt} but still premium and realistic (not AI stock).
 */
export function buildImagePrompt(topic: string): string {
  return (
    `Authentic candid editorial photograph representing "${topic}" in a real professional setting, ` +
    "shown over-the-shoulder or as a hands/details close-up (face not the focus), natural window light, " +
    "shot on a 50mm lens, shallow depth of field, Kodak Portra color. " +
    IMAGE_STYLE_SUFFIX
  );
}

/**
 * Ask the text AI to art-direct a bespoke, ON-TOPIC image prompt for a post
 * topic, then hand it to the image model. This is what makes the picture
 * actually relate to the topic (a concrete visual metaphor) instead of a
 * generic abstract blob. Falls back to {@link buildImagePrompt} if the text
 * gateway is unconfigured or errors.
 */
export async function craftImagePrompt(topic: string): Promise<string> {
  try {
    const { callGateway } = await import("./ai-gateway.server");
    const { content } = await callGateway({
      messages: [
        {
          role: "system",
          content:
            "You are a photo editor commissioning a real editorial photograph for a LinkedIn post. " +
            "Given a topic, write ONE image prompt (35-60 words) for a single authentic, candid, " +
            "documentary-style photo a viewer instantly connects to the topic: real people doing " +
            "something believable, in a real environment, with natural human moments. " +
            "Make it look like a genuine magazine/press photograph, NOT AI stock art. " +
            "REQUIRE photographic realism: specify natural or window lighting, a real location, lens " +
            "(e.g. 35mm/50mm), shallow depth of field, and a filmic color look (e.g. Kodak Portra). " +
            "IMPORTANT — avoid uncanny AI faces: do NOT make a person's face the focal point. Prefer " +
            "compositions seen from behind, over-the-shoulder, side profile with the face turned away, " +
            "hands/details close-ups, silhouettes, or people at a moderate distance. If a face must appear, " +
            "keep it small, softly lit and partially angled — never a tight front-facing close-up portrait. " +
            "STRICTLY AVOID the cheap-AI look: no sci-fi holograms, no glowing blue UI/HUD, no floating " +
            "digital interfaces, no futuristic neon, no abstract glowing particles, wires or 'data streams' " +
            "(unless the topic is explicitly about that). If a screen appears keep it incidental and out of " +
            "focus. No text, letters, words, numbers, charts or logos as focal elements. " +
            "Respond with ONLY the prompt text — no quotes, no preamble, no explanation.",
        },
        { role: "user", content: `Topic: ${topic}` },
      ],
      temperature: 0.9,
    });
    const cleaned = content
      .trim()
      .replace(/^["'`]+|["'`]+$/g, "")
      .replace(/\s+/g, " ")
      .slice(0, 600);
    if (cleaned.length < 15) return buildImagePrompt(topic);
    return `${cleaned} ${IMAGE_STYLE_SUFFIX}`;
  } catch {
    return buildImagePrompt(topic);
  }
}

/**
 * Generate an image via the free multi-provider gateway and store it in the
 * public `post-media` bucket under the user's folder. Returns a public URL
 * ready to attach to a post. Works with any Supabase client that can write to
 * `post-media/<userId>/…` (the user's RLS client, or the service-role client).
 */
export async function generateAndStoreImage(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts: { prompt: string; size?: ImageSize },
): Promise<{ url: string; model: string; name: string }> {
  const { generateImageBytes } = await import("./ai-image-gateway.server");
  const { bytes, contentType, model } = await generateImageBytes({
    prompt: opts.prompt,
    size: opts.size,
  });

  const ext = EXT[contentType] ?? "png";
  const safeType = EXT[contentType] ? contentType : "image/png";
  const path = `${userId}/ai-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("post-media")
    .upload(path, new Blob([bytes], { type: safeType }), {
      cacheControl: "3600",
      contentType: safeType,
      upsert: false,
    });
  if (error) throw new Error(`Could not store generated image: ${error.message}`);

  const { data: pub } = supabase.storage.from("post-media").getPublicUrl(path);
  return { url: pub.publicUrl, model, name: `ai-image.${ext}` };
}
