-- One-to-one voice call history.
ALTER TABLE IF EXISTS public.mp_calls RENAME COLUMN call_type TO kind;
ALTER TABLE IF EXISTS public.mp_calls RENAME COLUMN duration_sec TO duration_seconds;

ALTER TABLE IF EXISTS public.mp_calls ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE IF EXISTS public.mp_calls ADD COLUMN IF NOT EXISTS answered_at TIMESTAMPTZ;
ALTER TABLE IF EXISTS public.mp_calls ADD COLUMN IF NOT EXISTS duration_seconds INTEGER NOT NULL DEFAULT 0;

UPDATE public.mp_calls
SET kind = COALESCE(kind, 'voice')
WHERE kind IS NULL;

UPDATE public.mp_calls
SET status = CASE status
  WHEN 'ringing' THEN 'started'
  WHEN 'connected' THEN 'answered'
  WHEN 'ended' THEN 'answered'
  ELSE status
END
WHERE status IN ('ringing', 'connected', 'ended');

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'mp_calls_status_check'
  ) THEN
    ALTER TABLE public.mp_calls DROP CONSTRAINT mp_calls_status_check;
  END IF;
  ALTER TABLE public.mp_calls
    ADD CONSTRAINT mp_calls_status_check
    CHECK (status IN ('started', 'answered', 'rejected', 'missed', 'failed'));
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'mp_calls_kind_check'
  ) THEN
    ALTER TABLE public.mp_calls DROP CONSTRAINT mp_calls_kind_check;
  END IF;
  ALTER TABLE public.mp_calls
    ADD CONSTRAINT mp_calls_kind_check
    CHECK (kind IN ('voice'));
END $$;

CREATE INDEX IF NOT EXISTS mp_calls_caller_idx ON public.mp_calls (caller_id, started_at DESC);
CREATE INDEX IF NOT EXISTS mp_calls_callee_idx ON public.mp_calls (callee_id, started_at DESC);
