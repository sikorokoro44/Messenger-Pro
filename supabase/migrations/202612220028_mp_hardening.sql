-- Messenger Pro Web - attachment access audit and app lock background relock
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS app_lock_background_at TEXT;

CREATE TABLE IF NOT EXISTS public.mp_attachment_audits (
  id TEXT PRIMARY KEY,
  attachment_id TEXT NOT NULL REFERENCES public.mp_attachments(id) ON DELETE CASCADE,
  ip_addr TEXT,
  via TEXT NOT NULL DEFAULT 'link',
  created_at TEXT NOT NULL
);

ALTER TABLE public.mp_attachment_audits ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.mp_attachment_audits TO service_role;
