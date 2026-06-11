import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const SchedulePostInput = z
  .object({
    content: z.string().max(3000).default(""),
    hashtags: z.array(z.string().max(60)).max(20).default([]),
    scheduled_at: z.string().datetime().nullable().optional(),
    status: z.enum(["draft", "scheduled"]).default("scheduled"),
    media_urls: z.array(z.string().url()).max(9).default([]),
    ai_generated: z.boolean().default(false),
    auto_topic: z.string().min(2).max(500).nullable().optional(),
    auto_tone: z.string().max(40).nullable().optional(),
    auto_audience: z.string().max(40).nullable().optional(),
    auto_length: z.string().max(20).nullable().optional(),
  })
  .refine((d) => (d.content && d.content.trim().length > 0) || (d.auto_topic && d.auto_topic.trim().length > 0), {
    message: "Provide content or a topic for auto-generation.",
  });

export const createPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => SchedulePostInput.parse(data))
  .handler(async ({ data, context }) => {
    // Free-plan cap: 10 active scheduled posts
    const { data: sub } = await context.supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!sub || sub.plan === "free") {
      const { count } = await context.supabase
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId)
        .eq("status", "scheduled");
      if ((count ?? 0) >= 10 && data.status === "scheduled") {
        throw new Error("Free plan limit reached (10 scheduled posts). Upgrade to Pro for unlimited.");
      }
    }

    const { data: post, error } = await context.supabase
      .from("posts")
      .insert({
        user_id: context.userId,
        platform: "linkedin",
        content: data.content ?? "",
        hashtags: data.hashtags,
        media_urls: data.media_urls,
        status: data.status,
        scheduled_at: data.scheduled_at,
        ai_generated: data.ai_generated,
        auto_topic: data.auto_topic ?? null,
        auto_tone: data.auto_tone ?? null,
        auto_audience: data.auto_audience ?? null,
        auto_length: data.auto_length ?? null,
      })
      .select()
      .single();
    if (error) throw error;
    return post;
  });

const UpdatePostInput = z.object({
  id: z.string().uuid(),
  content: z.string().min(1).max(3000).optional(),
  hashtags: z.array(z.string().max(60)).max(20).optional(),
  scheduled_at: z.string().datetime().nullable().optional(),
  status: z.enum(["draft", "scheduled"]).optional(),
});

export const updatePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => UpdatePostInput.parse(data))
  .handler(async ({ data, context }) => {
    const { id, ...patch } = data;
    const { data: post, error } = await context.supabase
      .from("posts")
      .update(patch)
      .eq("id", id)
      .eq("user_id", context.userId)
      .select()
      .single();
    if (error) throw error;
    return post;
  });

export const deletePost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("posts")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw error;
    return { ok: true };
  });

// Stubbed publishing — until a real LinkedIn Developer app is configured.
// Records the attempt in publishing_logs and marks the post as published with a fake id.
export const publishPostNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data, context }) => {
    const { data: post, error } = await context.supabase
      .from("posts")
      .select("*")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error || !post) throw new Error("Post not found");

    await context.supabase
      .from("posts")
      .update({ status: "publishing" })
      .eq("id", data.id)
      .eq("user_id", context.userId);

    // -- Real LinkedIn publish would go here using the user's social_accounts.access_token --
    const fakeId = `stub_${Date.now()}`;
    const { data: updated, error: upErr } = await context.supabase
      .from("posts")
      .update({
        status: "published",
        published_at: new Date().toISOString(),
        platform_post_id: fakeId,
      })
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .select()
      .single();
    if (upErr) throw upErr;

    await context.supabase.from("publishing_logs").insert({
      post_id: data.id,
      user_id: context.userId,
      status: "published",
      message: "Stub publish — LinkedIn API not yet configured.",
    });

    return updated;
  });

// Stub LinkedIn connection (no real OAuth yet).
export const connectLinkedInStub = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("social_accounts")
      .upsert(
        {
          user_id: context.userId,
          platform: "linkedin",
          platform_user_id: `demo_${context.userId.slice(0, 8)}`,
          display_name: "Demo LinkedIn Account",
          is_stub: true,
        },
        { onConflict: "user_id,platform" },
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  });

export const disconnectLinkedIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("social_accounts")
      .delete()
      .eq("user_id", context.userId)
      .eq("platform", "linkedin");
    if (error) throw error;
    return { ok: true };
  });
