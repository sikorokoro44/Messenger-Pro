-- Messenger Pro Web - contacts and presence
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS presence_expires_at TEXT;
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS custom_presence TEXT NOT NULL DEFAULT '';
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS presence_alerts_json TEXT NOT NULL DEFAULT '{}';

ALTER TABLE public.mp_contacts ADD COLUMN IF NOT EXISTS birthday TEXT;
ALTER TABLE public.mp_contacts ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;
