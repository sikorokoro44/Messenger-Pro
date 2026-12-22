-- Messenger Pro Web - saved recent searches
--
-- Additive, repeatable upgrade: the recent search list for each account.

ALTER TABLE public.mp_user_settings
  ADD COLUMN IF NOT EXISTS search_history_json TEXT NOT NULL DEFAULT '[]';
