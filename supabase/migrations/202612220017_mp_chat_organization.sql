-- Messenger Pro Web - chat labels and chat priority
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS labels_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS chat_priority INTEGER NOT NULL DEFAULT 0;
