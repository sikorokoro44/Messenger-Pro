-- Messenger Pro Web - account rules
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Africa/Mbabane';
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS consent_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS suspension_reason TEXT;
