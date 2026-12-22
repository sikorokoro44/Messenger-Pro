-- Messenger Pro Web - call states, audio and call safety
--
-- Additive, repeatable upgrade. Stores why a call failed and whether the
-- call is on hold, so the history and both call screens agree.

ALTER TABLE public.mp_calls ADD COLUMN IF NOT EXISTS failure_reason TEXT;
ALTER TABLE public.mp_calls ADD COLUMN IF NOT EXISTS held BOOLEAN NOT NULL DEFAULT FALSE;
