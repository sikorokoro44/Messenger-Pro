-- Messenger Pro Web - themes, fonts, density and wallpapers
--
-- Additive, repeatable upgrade.

ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS font_style TEXT NOT NULL DEFAULT 'sans';
ALTER TABLE public.mp_user_settings ADD COLUMN IF NOT EXISTS custom_theme_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE public.mp_conversation_members ADD COLUMN IF NOT EXISTS wallpaper TEXT NOT NULL DEFAULT '';
