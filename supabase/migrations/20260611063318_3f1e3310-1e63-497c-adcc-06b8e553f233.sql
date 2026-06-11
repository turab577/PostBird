
ALTER TABLE public.posts
  ADD COLUMN IF NOT EXISTS auto_topic TEXT,
  ADD COLUMN IF NOT EXISTS auto_tone TEXT,
  ADD COLUMN IF NOT EXISTS auto_audience TEXT,
  ADD COLUMN IF NOT EXISTS auto_length TEXT;

CREATE INDEX IF NOT EXISTS posts_due_idx
  ON public.posts (status, scheduled_at)
  WHERE status = 'scheduled';
