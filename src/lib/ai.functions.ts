import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PostGenInput } from "@/lib/ai-content.server";

export const generatePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PostGenInput.parse(data))
  .handler(async ({ data, context }) => {
    // Free plan: 5 AI generations per day.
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

    const { generateOnePost } = await import("@/lib/ai-content.server");
    const { content, hashtags, model } = await generateOnePost(data);

    await context.supabase.from("ai_generations").insert({
      user_id: context.userId,
      topic: data.topic,
      tone: data.tone,
      length: data.length,
      audience: data.audience,
      generated_content: content,
      hashtags,
      model,
    });

    return { content, hashtags };
  });
