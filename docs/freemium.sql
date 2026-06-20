-- ════════════════════════════════════════════════════════════════
-- DinarGPT — Mode FREEMIUM (essai gratuit)
-- À exécuter UNE FOIS dans Supabase (SQL Editor).
--
-- Tout nouvel inscrit reçoit un membre `plan = 'free'`, actif=true, avec
-- 100 000 tokens offerts (pool pondéré → coût ≈ 0,20 $ max, tous modèles).
--
-- PRÉREQUIS : la contrainte members_plan_check doit ACCEPTER la valeur 'free'.
-- La table stocke historiquement : 'starter' (=Standard), 'pro', 'business'
-- (=Expert). On recrée la contrainte pour y ajouter 'free'.
--
-- ⚠️ Le pool de tokens (docs/token-pool.sql) doit AUSSI être appliqué :
--    c'est lui qui plafonne réellement l'essai à 100 000 tokens. Sans lui,
--    le comptage est fail-open (essai non plafonné).
-- ════════════════════════════════════════════════════════════════

-- 1) Autoriser la valeur 'free' dans la colonne plan.
alter table members drop constraint if exists members_plan_check;
alter table members
  add constraint members_plan_check
  check (plan in ('free', 'starter', 'pro', 'business'));

-- 2) (Vérification) lister la définition de la contrainte :
--   select pg_get_constraintdef(oid) from pg_constraint where conname = 'members_plan_check';

-- ── Rappel ────────────────────────────────────────────────────────
-- La création de la ligne membre 'free' est faite côté serveur via la clé
-- service_role (api/subscription/request.js → ensureFreeMember), donc RLS
-- n'a pas besoin de policy INSERT côté client. La LECTURE de sa propre ligne
-- (boot() de app.html, barre de pool) utilise la policy SELECT déjà en place
-- pour les abonnés payants.
