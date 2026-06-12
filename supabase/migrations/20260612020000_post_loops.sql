-- "Loop post" automation: a recurring engine that auto-generates and publishes
-- LinkedIn posts on a cadence from a pool of user-supplied topics.
-- Replaces the old AI Planner (one-shot per-slot scheduling).
--
-- Each minute the publish-due hook materializes due loops into scheduled posts
-- (scheduled_at = now), which the same run then generates + publishes.

CREATE TABLE IF NOT EXISTS public.post_loops (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  topics          TEXT[] NOT NULL DEFAULT '{}',          -- pool the AI picks from
  frequency_count INT NOT NULL DEFAULT 1,                -- posts per period
  frequency_unit  TEXT NOT NULL DEFAULT 'week',          -- 'day' | 'week' | 'month'
  post_time       TEXT NOT NULL DEFAULT '09:00',         -- HH:mm wall-clock
  timezone        TEXT NOT NULL DEFAULT 'UTC',           -- IANA tz the time is anchored to
  tone            TEXT NOT NULL DEFAULT 'professional',
  audience        TEXT NOT NULL DEFAULT 'general',
  length          TEXT NOT NULL DEFAULT 'medium',
  last_topic      TEXT,                                  -- last picked topic (avoid immediate repeat)
  recent_topics   TEXT[] NOT NULL DEFAULT '{}',          -- recent picks (reduce repeats)
  next_run_at     TIMESTAMPTZ NOT NULL,                  -- when the next post fires
  active          BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.post_loops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "users manage own loops" ON public.post_loops;
CREATE POLICY "users manage own loops"
  ON public.post_loops
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- The cron processor scans for due, active loops.
CREATE INDEX IF NOT EXISTS post_loops_due_idx
  ON public.post_loops (next_run_at)
  WHERE active = TRUE;

CREATE INDEX IF NOT EXISTS post_loops_user_idx
  ON public.post_loops (user_id);
