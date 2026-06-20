-- ════════════════════════════════════════════════════════════════
-- DinarGPT — Pool de tokens MENSUEL pondéré
-- À exécuter UNE FOIS dans Supabase (SQL Editor).
--
-- Tant que ces colonnes n'existent pas, le code est FAIL-OPEN : le chat
-- fonctionne normalement mais le pool n'est ni compté ni affiché. Après
-- migration, le comptage pondéré + la barre s'activent automatiquement.
-- ════════════════════════════════════════════════════════════════

alter table members
  add column if not exists tokens_pool_used bigint      not null default 0,
  add column if not exists tokens_reset_at  timestamptz;

-- (Optionnel) repartir tout le monde à zéro / forcer un renouvellement
-- au 1er du mois prochain dès le prochain message :
update members set tokens_pool_used = 0, tokens_reset_at = null;

-- Rappel du dimensionnement (lib/models.mjs = source de vérité) :
--   Référence 2 $/1M tokens, marge 50%, USD = 250 DA
--   Standard 990 DA  -> 1 000 000 tokens / mois
--   Pro      3100 DA -> 3 000 000 tokens / mois
--   Expert   6000 DA -> 6 000 000 tokens / mois
-- Le pool est PONDÉRÉ : chaque modèle le consomme à un rythme = coût_réel/2$.
--   DeepSeek 0.15x · Flash/mini 1x · Haiku 2x · Gemini Pro 4x ·
--   GPT-5/Sonnet 5.5x · Opus 9x  (cf. MODEL_WEIGHTS).
