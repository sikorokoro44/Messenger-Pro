-- Messenger Pro Web - everyday messenger features
--
-- Additive, repeatable upgrade for existing deployments that already applied
-- 202612040010_mp_durable_persistence.sql. Adds:
--   * users.last_seen_at (presence),
--   * conversation_members.cleared_at and deleted_at (per-user clear/delete),
--   * message_stars.is_starred (star and pin can be toggled independently),
--   * message_hides (per-user delete for me),
--   * the mp_message_hides RLS lockdown (service_role only, no browser access).
--
-- No existing row is deleted and no column is dropped.


ALTER TABLE public.mp_users ADD COLUMN IF NOT EXISTS last_seen_at TEXT;
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS cleared_at TEXT;
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS deleted_at TEXT;
ALTER TABLE public.mp_message_stars ADD COLUMN IF NOT EXISTS is_starred INTEGER DEFAULT 1;
UPDATE public.mp_message_stars SET is_starred = 1 WHERE is_starred IS NULL;

CREATE TABLE IF NOT EXISTS public.mp_message_hides (
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  message_id TEXT NOT NULL REFERENCES public.mp_messages(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, message_id)
);

CREATE INDEX IF NOT EXISTS mp_idx_message_hides_user ON public.mp_message_hides(user_id);

ALTER TABLE public.mp_message_hides ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mp_message_hides FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.mp_message_hides TO service_role;

