-- ════════════════════════════════════════════════════════════════
-- payments — Flux SlickPay (encaissement marchand)
-- À exécuter dans Supabase → SQL Editor AVANT de réactiver SlickPay.
-- Colonnes alignées sur lib/supabaseAdmin.mjs (insertPayment / markPayment).
-- ════════════════════════════════════════════════════════════════

create table if not exists public.payments (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users(id) on delete set null,
  payment_id       text not null unique,          -- id de la facture SlickPay
  plan             text not null,                 -- standard | pro | expert
  amount           integer not null,              -- montant en DZD
  status           text not null default 'pending', -- 'pending' | 'success' | 'failed'
  paid_at          timestamptz,                   -- horodatage du paiement confirmé
  subscription_end timestamptz,                   -- fin d'abonnement calculée à l'activation
  created_at       timestamptz not null default now()
);

create index if not exists payments_user_id_idx    on public.payments (user_id);
create index if not exists payments_payment_id_idx  on public.payments (payment_id);
create index if not exists payments_status_idx      on public.payments (status);

alter table public.payments enable row level security;
-- Pas de policy : seul le service_role (routes /api/payment/*) lit/écrit.
