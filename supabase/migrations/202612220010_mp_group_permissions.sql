-- Messenger Pro Web - group permission overrides
--
-- Additive, repeatable upgrade. A member can get or lose single
-- permissions on top of the role defaults.


CREATE TABLE IF NOT EXISTS public.mp_group_permission_overrides (
  conversation_id TEXT NOT NULL REFERENCES public.mp_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES public.mp_users(id) ON DELETE CASCADE,
  allow_csv TEXT NOT NULL DEFAULT '',
  deny_csv TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, user_id)
);

