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
    auto_image: z.boolean().default(false),
    social_account_id: z.string().uuid().nullable().optional(),
  })
  .refine(
    (d) =>
      (d.content && d.content.trim().length > 0) ||
      (d.auto_topic && d.auto_topic.trim().length > 0),
    {
      message: "Provide content or a topic for auto-generation.",
    },
  );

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
      if ((count ?? 0) >= 3 && data.status === "scheduled") {
        throw new Error(
          "Free plan limit reached (3 scheduled posts). Upgrade to Pro for unlimited.",
        );
      }
    }

    // Only honor a chosen account that actually belongs to this user.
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
        auto_image: data.auto_image,
        social_account_id: socialAccountId,
      })
      .select()
      .single();
    if (error) throw error;
    return post;
  });

const UpdatePostInput = z.object({
  id: z.string().uuid(),
  content: z.string().max(3000).optional(),
  hashtags: z.array(z.string().max(60)).max(20).optional(),
  media_urls: z.array(z.string().url()).max(9).optional(),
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

// Real LinkedIn publish using the user's stored OAuth token + member URN.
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

    // Resolve which connected account to publish from: the one chosen on the post,
    // or the user's most recently connected real account as a fallback.
    const accountsQuery = context.supabase
      .from("social_accounts")
      .select("access_token,platform_user_id,expires_at,is_stub")
      .eq("user_id", context.userId)
      .eq("platform", "linkedin");
    const { data: account } = post.social_account_id
      ? await accountsQuery.eq("id", post.social_account_id).maybeSingle()
      : await accountsQuery
          .eq("is_stub", false)
          .order("connected_at", { ascending: false })
          .limit(1)
          .maybeSingle();

    if (!account || account.is_stub || !account.access_token || !account.platform_user_id) {
      throw new Error("Connect a real LinkedIn account in Settings before publishing.");
    }
    if (account.expires_at && new Date(account.expires_at).getTime() < Date.now()) {
      throw new Error("LinkedIn token expired. Reconnect LinkedIn in Settings.");
    }

    await context.supabase
      .from("posts")
      .update({ status: "publishing" })
      .eq("id", data.id)
      .eq("user_id", context.userId);

    const lk = await import("@/lib/linkedin.server");
    try {
      const cfg = lk.getLinkedInConfig();
      const commentary = lk.buildCommentary(post.content ?? "", post.hashtags ?? []);
      const urn = await lk.publishMemberPost({
        cfg,
        accessToken: account.access_token,
        authorSub: account.platform_user_id,
        commentary,
        media: lk.mediaFromUrls(post.media_urls),
      });

      const { data: updated, error: upErr } = await context.supabase
        .from("posts")
        .update({
          status: "published",
          published_at: new Date().toISOString(),
          platform_post_id: urn,
          error_message: null,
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
        message: `Published to LinkedIn (${urn || "ok"}).`,
      });
      return updated;
    } catch (e) {
      const message = e instanceof Error ? e.message : "LinkedIn publish failed";
      await context.supabase
        .from("posts")
        .update({ status: "failed", error_message: message.slice(0, 500) })
        .eq("id", data.id)
        .eq("user_id", context.userId);
      await context.supabase.from("publishing_logs").insert({
        post_id: data.id,
        user_id: context.userId,
        status: "failed",
        message: message.slice(0, 500),
      });
      throw new Error(message);
    }
  });

// Begin real LinkedIn OAuth: returns an authorize URL the client redirects to.
export const startLinkedInAuth = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const lk = await import("@/lib/linkedin.server");
    const cfg = lk.getLinkedInConfig();
    const state = await lk.signState(context.userId, cfg.stateSecret);
    return { url: lk.buildAuthUrl(cfg, state) };
  });

// Stub LinkedIn connection (legacy demo path; real flow is startLinkedInAuth).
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
        // Matches the multi-account unique index (user_id, platform, platform_user_id).
        { onConflict: "user_id,platform,platform_user_id" },
      )
      .select()
      .single();
    if (error) throw error;
    return data;
  });

export const disconnectLinkedIn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) =>
    z.object({ accountId: z.string().uuid().optional() }).parse(data ?? {}),
  )
  .handler(async ({ data, context }) => {
    // Disconnect one specific account when an id is given; otherwise (legacy
    // callers) disconnect every LinkedIn account for the user.
    let query = context.supabase
      .from("social_accounts")
      .delete()
      .eq("user_id", context.userId)
      .eq("platform", "linkedin");
    if (data.accountId) query = query.eq("id", data.accountId);
    const { error } = await query;
    if (error) throw error;
    return { ok: true };
  });
