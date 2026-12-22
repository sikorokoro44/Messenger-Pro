-- Messenger Pro Web - notification priority settings
--
-- Additive, repeatable upgrade: per account priority overrides stored as JSON.

ALTER TABLE public.mp_notification_prefs
  ADD COLUMN IF NOT EXISTS priority_json TEXT NOT NULL DEFAULT '{}';
