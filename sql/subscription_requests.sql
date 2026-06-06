-- ════════════════════════════════════════════════════════════════
-- subscription_requests — Mode manuel temporaire (EmailJS)
-- À exécuter dans Supabase → SQL Editor.
-- Stocke les demandes d'abonnement en attendant l'activation manuelle.
-- ════════════════════════════════════════════════════════════════

create table if not exists public.subscription_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete set null,
  user_email   text not null,
  user_name    text,
  plan         text not null,
  amount       integer not null,
  status       text not null default 'pending', -- 'pending', 'contacted', 'paid', 'activated'
  notes        text,
  created_at   timestamptz not null default now(),
  contacted_at timestamptz,
  activated_at timestamptz
);

create index if not exists subscription_requests_user_id_idx
  on public.subscription_requests (user_id);
create index if not exists subscription_requests_status_idx
  on public.subscription_requests (status);

alter table public.subscription_requests enable row level security;
-- Pas de policy : seul le service_role (routes /api/subscription/*) lit/écrit.
