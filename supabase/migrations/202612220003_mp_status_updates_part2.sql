-- Messenger Pro Web - status updates (stories), part 2
--
-- Additive, repeatable upgrade. Adds custom audience list, save permission,
-- caption and placement columns to mp_statuses, plus reaction and report tables.

ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS audience_list TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS allow_download BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS caption TEXT;
ALTER TABLE public.mp_statuses ADD COLUMN IF NOT EXISTS sticker_placement TEXT NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS public.mp_status_reactions (
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  emoji TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (status_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.mp_status_reports (
  id TEXT PRIMARY KEY,
  status_id TEXT NOT NULL REFERENCES public.mp_statuses(id) ON DELETE CASCADE,
  reporter_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS mp_idx_status_reactions_status ON public.mp_status_reactions(status_id);
CREATE INDEX IF NOT EXISTS mp_idx_status_reports_status ON public.mp_status_reports(status_id);