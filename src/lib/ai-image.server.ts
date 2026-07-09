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

/** Turn a post topic into a solid text-free illustration prompt. */
export function buildImagePrompt(topic: string): string {
  return `A clean, modern, professional editorial illustration for a LinkedIn post about "${topic}". High quality, tasteful color palette, good composition. No text, no words, no watermark, no logos.`;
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
