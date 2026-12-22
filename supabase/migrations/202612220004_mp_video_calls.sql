-- One-to-one video call records: kind column (voice or video), default voice.
ALTER TABLE IF EXISTS public.mp_calls ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'voice';

UPDATE public.mp_calls
SET kind = COALESCE(kind, 'voice')
WHERE kind IS NULL;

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
    CHECK (kind IN ('voice', 'video'));
END $$;

CREATE INDEX IF NOT EXISTS mp_calls_kind_idx ON public.mp_calls (kind);