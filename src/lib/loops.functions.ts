import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { computeFirstRun, type FrequencyUnit } from "@/lib/loop-schedule";
import type { Database } from "@/integrations/supabase/types";

type LoopUpdate = Database["public"]["Tables"]["post_loops"]["Update"];

const FREQ_UNITS = ["day", "week", "month"] as const;

const LoopShape = {
  topics: z.array(z.string().trim().min(2).max(500)).min(1).max(50),
  frequency_count: z.number().int().min(1).max(30).default(1),
  frequency_unit: z.enum(FREQ_UNITS).default("week"),
  post_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .default("09:00"),
  timezone: z.string().min(1).max(64).default("UTC"),
  tone: z.string().max(40).default("professional"),
  audience: z.string().max(40).default("general"),
  length: z.string().max(20).default("medium"),
  auto_image: z.boolean().default(false),
  social_account_id: z.string().uuid().nullable().optional(),
};

const CreateLoopInput = z.object(LoopShape);

export const listLoops = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("post_loops")
      .select("*")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  });

export const createLoop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => CreateLoopInput.parse(data))
  .handler(async ({ data, context }) => {
    // Auto Loop is a Pro-only feature.
    const { data: sub } = await context.supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!sub || sub.plan === "free") {
      throw new Error("Auto Loop is a Pro feature. Upgrade to Pro to automate posting.");
    }

    const nextRun = computeFirstRun({
      postTime: data.post_time,
      timezone: data.timezone,
      unit: data.frequency_unit as FrequencyUnit,
      from: new Date(),
    });

    // Only honor a target account that belongs to this user.
    let socialAccountId: string | null = null;
    if (data.social_account_id) {
      const { data: acct } = await context.supabase
        .from("social_accounts")
        .select("id")
        .eq("id", data.social_account_id)
        .eq("user_id", context.userId)
        .maybeSingle();
      socialAccountId = acct?.id ?? null;
    }

    const { data: loop, error } = await context.supabase
      .from("post_loops")
      .insert({
        user_id: context.userId,
        topics: data.topics,
        frequency_count: data.frequency_count,
        frequency_unit: data.frequency_unit,
        post_time: data.post_time,
        timezone: data.timezone,
        tone: data.tone,
        audience: data.audience,
        length: data.length,
        auto_image: data.auto_image,
        next_run_at: nextRun.toISOString(),
        active: true,
        social_account_id: socialAccountId,
      })
      .select()
      .single();
    if (error) throw error;
    return loop;
  });

// How many sample posts a preview generates. Kept small so it demonstrates the
// "AI picks distinct topics and writes each" magic without burning the free
// plan's daily AI budget.
const MAX_PREVIEW_POSTS = 3;
const FREE_DAILY_AI_LIMIT = 5;

const PreviewLoopInput = z.object({
  topics: LoopShape.topics,
  tone: z.string().max(40).default("professional"),
  audience: z.string().max(40).default("general"),
  length: z.string().max(20).default("medium"),
});

// Generate a handful of sample posts for the given loop config WITHOUT creating
// or activating a loop. Available to every plan — it's how free users experience
// Auto Loop's value before upgrading. Previews draw from the same daily AI budget
// as manual generation, so they're naturally rate-limited (and metered) on Free.
export const previewLoop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => PreviewLoopInput.parse(data))
  .handler(async ({ data, context }) => {
    const { data: sub } = await context.supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", context.userId)
      .maybeSingle();
    const isFree = !sub || sub.plan === "free";

    // Distinct topics, capped for cost.
    const topics = data.topics.slice(0, MAX_PREVIEW_POSTS);
    let allowed = topics.length;

    if (isFree) {
      const since = new Date();
      since.setHours(0, 0, 0, 0);
      const { count } = await context.supabase
        .from("ai_generations")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .gte("created_at", since.toISOString());
      const remaining = FREE_DAILY_AI_LIMIT - (count ?? 0);
      if (remaining <= 0) {
        throw new Error(
          `Free plan: ${FREE_DAILY_AI_LIMIT} AI generations per day. Upgrade to Pro for unlimited previews.`,
        );
      }
      allowed = Math.min(allowed, remaining);
    }

    const { coercePostParams, generateOnePost } = await import("@/lib/ai-content.server");
    const params = coercePostParams(data);

    const picked = topics.slice(0, allowed);
    const posts: { topic: string; content: string; hashtags: string[] }[] = [];
    for (const topic of picked) {
      const gen = await generateOnePost({ topic, ...params });
      // Count the preview against the user's generation history (meters Free plan).
      await context.supabase.from("ai_generations").insert({
        user_id: context.userId,
        topic,
        tone: params.tone,
        length: params.length,
        audience: params.audience,
        generated_content: gen.content,
        hashtags: gen.hashtags,
        model: gen.model,
      });
      posts.push({ topic, content: gen.content, hashtags: gen.hashtags });
    }

    return { posts, generated: posts.length, requested: data.topics.length, isFree };
  });

const UpdateLoopInput = z.object({
  id: z.string().uuid(),
  topics: LoopShape.topics.optional(),
  frequency_count: z.number().int().min(1).max(30).optional(),
  frequency_unit: z.enum(FREQ_UNITS).optional(),
  post_time: z
    .string()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:mm")
    .optional(),
  timezone: z.string().min(1).max(64).optional(),
  tone: z.string().max(40).optional(),
  audience: z.string().max(40).optional(),
  length: z.string().max(20).optional(),
  auto_image: z.boolean().optional(),
  active: z.boolean().optional(),
});

export const updateLoop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => UpdateLoopInput.parse(data))
  .handler(async ({ data, context }) => {
    const { id, ...patch } = data;

    // Load current so we can recompute the schedule if timing changed.
    const { data: current, error: loadErr } = await context.supabase
      .from("post_loops")
      .select("*")
      .eq("id", id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (loadErr || !current) throw new Error("Loop not found");

    const timingChanged =
      patch.post_time !== undefined ||
      patch.frequency_count !== undefined ||
      patch.frequency_unit !== undefined ||
      patch.timezone !== undefined ||
      // Resuming a paused loop should re-anchor from now, not fire instantly.
      patch.active === true;

    const updatePayload: LoopUpdate = {
      ...patch,
      updated_at: new Date().toISOString(),
    };

    if (timingChanged) {
      updatePayload.next_run_at = computeFirstRun({
        postTime: patch.post_time ?? current.post_time,
        timezone: patch.timezone ?? current.timezone,
        unit: (patch.frequency_unit ?? current.frequency_unit) as FrequencyUnit,
        from: new Date(),
      }).toISOString();
    }

    const { data: loop, error } = await context.supabase
      .from("post_loops")
      .update(updatePayload)
      .eq("id", id)
      .eq("user_id", context.userId)
      .select()
      .single();
    if (error) throw error;
    return loop;
  });

export const deleteLoop = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("post_loops")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });
