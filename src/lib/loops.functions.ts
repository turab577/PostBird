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
    // Free plan: one active loop. Pro: unlimited.
    const { data: sub } = await context.supabase
      .from("subscriptions")
      .select("plan")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (!sub || sub.plan === "free") {
      const { count } = await context.supabase
        .from("post_loops")
        .select("id", { count: "exact", head: true })
        .eq("user_id", context.userId);
      if ((count ?? 0) >= 1) {
        throw new Error("Free plan allows 1 loop. Upgrade to Pro for more.");
      }
    }

    const nextRun = computeFirstRun({
      postTime: data.post_time,
      timezone: data.timezone,
      count: data.frequency_count,
      unit: data.frequency_unit as FrequencyUnit,
      from: new Date(),
    });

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
        next_run_at: nextRun.toISOString(),
        active: true,
      })
      .select()
      .single();
    if (error) throw error;
    return loop;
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
        count: patch.frequency_count ?? current.frequency_count,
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
