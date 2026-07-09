import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Either a free-form `prompt` (standalone generator) or a `topic` (the AI-post
// checkbox, which lets the server build a good illustration prompt from it).
export const ImageGenInput = z
  .object({
    prompt: z.string().min(3).max(1000).optional(),
    topic: z.string().min(2).max(500).optional(),
    size: z.enum(["square", "portrait", "landscape"]).default("square"),
  })
  .refine((d) => (d.prompt && d.prompt.trim()) || (d.topic && d.topic.trim()), {
    message: "Provide a prompt or a topic for the image.",
  });
export type ImageGenInput = z.infer<typeof ImageGenInput>;

/**
 * Generate an image via the free multi-provider gateway, store it in the
 * public `post-media` bucket, and return a public URL ready to attach to a post.
 * Shares the free-plan daily AI budget with text generation (5/day).
 */
export const generateImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ImageGenInput.parse(data))
  .handler(async ({ data, context }) => {
    // Free plan: 5 AI generations per day (shared across text + image).
    const { data: sub } = await context.supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!sub || sub.plan === "free") {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { count } = await context.supabase
        .from("ai_generations")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .gte("created_at", since.toISOString());
      if ((count ?? 0) >= 5) {
        throw new Error("Free plan: 5 AI generations per day. Upgrade to Pro for unlimited.");
      }
    }

    const { generateAndStoreImage, buildImagePrompt } = await import("@/lib/ai-image.server");
    const prompt = data.prompt?.trim() || buildImagePrompt(data.topic!.trim());
    const { url, model, name } = await generateAndStoreImage(context.supabase, context.userId, {
      prompt,
      size: data.size,
    });

    // Meter the generation (topic = prompt, content = image URL).
    await context.supabase.from("ai_generations").insert({
      user_id: context.userId,
      topic: (data.topic ?? data.prompt ?? prompt).slice(0, 500),
      generated_content: url,
      model,
    });

    return { url, model, name };
  });
