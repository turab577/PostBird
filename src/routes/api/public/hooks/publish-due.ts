import { createFileRoute } from "@tanstack/react-router";
import { callGateway } from "@/lib/ai-gateway.server";
import { computeNextRun, pickTopics, spreadBurst, type FrequencyUnit } from "@/lib/loop-schedule";

type LoopRow = {
  id: string;
  user_id: string;
  topics: string[];
  frequency_count: number;
  frequency_unit: string;
  last_topic: string | null;
  recent_topics: string[];
  next_run_at: string;
  tone: string;
  audience: string;
  length: string;
  auto_image: boolean;
  social_account_id: string | null;
};

type DuePost = {
  id: string;
  user_id: string;
  content: string;
  hashtags: string[];
  media_urls: string[] | null;
  auto_topic: string | null;
  auto_tone: string | null;
  auto_audience: string | null;
  auto_length: string | null;
  auto_image: boolean;
  social_account_id: string | null;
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

export const Route = createFileRoute("/api/public/hooks/publish-due")({
  server: {
    handlers: {
      // Both verbs supported: Vercel Cron sends GET (with an auto Authorization
      // Bearer CRON_SECRET header); manual/external callers can POST or pass ?secret=.
      GET: async ({ request }: { request: Request }) => guardAndRun(request),
      POST: async ({ request }: { request: Request }) => guardAndRun(request),
    },
  },
});

function guardAndRun(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const url = new URL(request.url);
    const provided =
      request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
      url.searchParams.get("secret") ??
      "";
    if (provided !== secret) {
      return Promise.resolve(Response.json({ ok: false, error: "unauthorized" }, { status: 401 }));
    }
  }
  return runPublishDue();
}

// Materialize due "loop posts" into scheduled posts so the publish pass below
// generates + publishes them. Emits `frequency_count` distinct-topic posts per
// due loop, then advances next_run_at by one full period. Weekly/monthly loops
// spread the posts across the period (see spreadBurst) so only the first lands
// now and the rest are scheduled on later days; daily loops fire all at once.
async function runDueLoops(
  supabaseAdmin: Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"],
  now: Date,
): Promise<number> {
  const { data: loops, error } = await supabaseAdmin
    .from("post_loops")
    .select(
      "id,user_id,topics,frequency_count,frequency_unit,last_topic,recent_topics,next_run_at,tone,audience,length,auto_image,social_account_id",
    )
    .eq("active", true)
    .lte("next_run_at", now.toISOString())
    .limit(50);

  if (error || !loops) return 0;

  // Auto Loop is Pro-only: skip (and pause) loops owned by non-Pro users.
  const userIds = [...new Set((loops as LoopRow[]).map((l) => l.user_id))];
  const { data: subs } = await supabaseAdmin
    .from("subscriptions")
    .select("user_id,plan")
    .in("user_id", userIds);
  const proUsers = new Set((subs ?? []).filter((s) => s.plan !== "free").map((s) => s.user_id));

  let created = 0;
  for (const loop of loops as LoopRow[]) {
    if (!proUsers.has(loop.user_id)) {
      // Free user — pause the loop so it stops being due every minute.
      await supabaseAdmin
        .from("post_loops")
        .update({ active: false, updated_at: now.toISOString() })
        .eq("id", loop.id);
      continue;
    }
    const advance = () =>
      computeNextRun({
        current: new Date(loop.next_run_at),
        unit: loop.frequency_unit as FrequencyUnit,
        from: now,
      }).toISOString();

    try {
      const topics = (loop.topics ?? []).map((t) => t.trim()).filter(Boolean);
      // No topics to draw from — just advance so it doesn't hot-loop every minute.
      if (topics.length === 0) {
        await supabaseAdmin
          .from("post_loops")
          .update({ next_run_at: advance(), updated_at: now.toISOString() })
          .eq("id", loop.id);
        continue;
      }

      // One burst = frequency_count distinct posts, all due now.
      const picks = pickTopics(
        topics,
        loop.frequency_count,
        loop.last_topic,
        loop.recent_topics ?? [],
      );

      // Spread the burst across the period for weekly/monthly loops so the posts
      // don't all land on the same day/time. Daily loops stay at `now`.
      const slots = spreadBurst({
        from: now,
        count: picks.length,
        unit: loop.frequency_unit as FrequencyUnit,
      });

      await supabaseAdmin.from("posts").insert(
        picks.map((pick, i) => ({
          user_id: loop.user_id,
          platform: "linkedin" as const,
          content: "",
          status: "scheduled" as const,
          scheduled_at: (slots[i] ?? now).toISOString(),
          ai_generated: true,
          auto_topic: pick,
          auto_tone: loop.tone,
          auto_audience: loop.audience,
          auto_length: loop.length,
          auto_image: loop.auto_image ?? false,
          social_account_id: loop.social_account_id ?? null,
        })),
      );

      // Track recent picks (whole burst) so the next one avoids them.
      const recent = [...picks.slice().reverse(), ...(loop.recent_topics ?? [])]
        .filter(Boolean)
        .slice(0, Math.max(1, Math.min(topics.length - 1, 10)));

      await supabaseAdmin
        .from("post_loops")
        .update({
          last_topic: picks[picks.length - 1] ?? loop.last_topic,
          recent_topics: recent,
          next_run_at: advance(),
          updated_at: now.toISOString(),
        })
        .eq("id", loop.id);

      created += picks.length;
    } catch {
      // Best-effort: still advance the schedule so one bad loop can't stall.
      await supabaseAdmin
        .from("post_loops")
        .update({ next_run_at: advance(), updated_at: now.toISOString() })
        .eq("id", loop.id);
    }
  }
  return created;
}

async function runPublishDue(): Promise<Response> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const now = new Date();
  const nowIso = now.toISOString();

  // Turn any due loops into scheduled posts BEFORE querying due posts, so they
  // publish within this same minute.
  const loopPosts = await runDueLoops(supabaseAdmin, now);
  const { data: due, error } = await supabaseAdmin
    .from("posts")
    .select(
      "id,user_id,content,hashtags,media_urls,auto_topic,auto_tone,auto_audience,auto_length,auto_image,social_account_id",
    )
    .eq("status", "scheduled")
    .lte("scheduled_at", nowIso)
    .limit(25);

  if (error) {
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }

  const results: Array<{ id: string; status: string; message?: string }> = [];

  for (const post of (due ?? []) as DuePost[]) {
    try {
      // Lock the row
      await supabaseAdmin.from("posts").update({ status: "publishing" }).eq("id", post.id);

      let content = post.content;
      let hashtags = post.hashtags ?? [];
      let mediaUrls = post.media_urls ?? [];

      if ((!content || content.trim().length === 0) && post.auto_topic) {
        const { content: raw } = await callGateway({
          messages: [
            {
              role: "system",
              content:
                "You are an expert LinkedIn content writer. Always respond with strict JSON.",
            },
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

      // Opt-in AI image (Pro-only): generate + attach one when the post/loop
      // asked for it and nothing is attached yet. Best-effort — a failure here
      // must not block publishing the text, so we swallow errors and log them.
      let imageAllowed = false;
      if (post.auto_image && mediaUrls.length === 0 && post.auto_topic) {
        const { data: sub } = await supabaseAdmin
          .from("subscriptions")
          .select("plan")
          .eq("user_id", post.user_id)
          .maybeSingle();
        const { isPaidPlan } = await import("@/lib/plan");
        imageAllowed = isPaidPlan(sub?.plan);
      }
      if (imageAllowed && post.auto_topic) {
        try {
          const { generateAndStoreImage, craftImagePrompt } = await import("@/lib/ai-image.server");
          const { url } = await generateAndStoreImage(supabaseAdmin, post.user_id, {
            prompt: await craftImagePrompt(post.auto_topic),
          });
          mediaUrls = [url];
        } catch (imgErr) {
          await supabaseAdmin.from("publishing_logs").insert({
            post_id: post.id,
            user_id: post.user_id,
            status: "publishing",
            message: `AI image generation failed (publishing text only): ${
              imgErr instanceof Error ? imgErr.message : String(imgErr)
            }`.slice(0, 500),
          });
        }
      }

      // Real LinkedIn publish. Use the account chosen on the post, or fall back to
      // the user's most recently connected real account.
      const accountQuery = supabaseAdmin
        .from("social_accounts")
        .select("access_token,platform_user_id,expires_at,is_stub")
        .eq("user_id", post.user_id)
        .eq("platform", "linkedin");
      const { data: account } = post.social_account_id
        ? await accountQuery.eq("id", post.social_account_id).maybeSingle()
        : await accountQuery
            .eq("is_stub", false)
            .order("connected_at", { ascending: false })
            .limit(1)
            .maybeSingle();

      if (!account || account.is_stub || !account.access_token || !account.platform_user_id) {
        throw new Error("No connected LinkedIn account for this user.");
      }
      if (account.expires_at && new Date(account.expires_at).getTime() < Date.now()) {
        throw new Error("LinkedIn token expired — user must reconnect.");
      }

      const lk = await import("@/lib/linkedin.server");
      const cfg = lk.getLinkedInConfig();
      const urn = await lk.publishMemberPost({
        cfg,
        accessToken: account.access_token,
        authorSub: account.platform_user_id,
        commentary: lk.buildCommentary(content, hashtags),
        media: lk.mediaFromUrls(mediaUrls),
      });

      await supabaseAdmin
        .from("posts")
        .update({
          content,
          hashtags,
          media_urls: mediaUrls,
          status: "published",
          published_at: new Date().toISOString(),
          platform_post_id: urn,
          ai_generated: !!post.auto_topic,
          error_message: null,
        })
        .eq("id", post.id);

      await supabaseAdmin.from("publishing_logs").insert({
        post_id: post.id,
        user_id: post.user_id,
        status: "published",
        message: post.auto_topic
          ? `Auto-generated and published to LinkedIn (${urn || "ok"}).`
          : `Published to LinkedIn (${urn || "ok"}).`,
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

  return Response.json({ ok: true, loops: loopPosts, processed: results.length, results });
}
