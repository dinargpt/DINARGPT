// ════════════════════════════════════════════════════════════════
// lib/supabaseAdmin.mjs — Accès Supabase avec la clé SERVICE ROLE
//
// Utilisé UNIQUEMENT côté serveur (routes /api/payment/*) pour activer
// un compte sans session utilisateur (la redirection/webhook n'a pas
// de token). Contourne RLS → ne JAMAIS exposer la clé au client.
//
// Variables : SUPABASE_URL (fallback public), SUPABASE_SERVICE_ROLE_KEY (obligatoire)
// ════════════════════════════════════════════════════════════════

import { toDbPlan, normalizePlan } from './models.mjs';

const SUPABASE_URL =
  process.env.SUPABASE_URL || 'https://orxbgdqgewyrgmazopll.supabase.co';
// Clé publique (anon), utilisée uniquement pour vérifier un mot de passe
// (grant_type=password) — jamais pour contourner RLS.
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9yeGJnZHFnZXd5cmdtYXpvcGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4MDUxMDMsImV4cCI6MjA5NDM4MTEwM30.eBKDCKgpff9XMnFsUFVSoAULbKiQCQ-eAW4XhIF1RNg';

function serviceKey() {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!k) throw new Error('SUPABASE_SERVICE_ROLE_KEY manquante (variable d\'environnement)');
  return k;
}
function headers(extra = {}) {
  const k = serviceKey();
  return { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json', ...extra };
}
function rest(path) {
  return `${SUPABASE_URL}/rest/v1/${path}`;
}

// ── payments ──────────────────────────────────────────────────────
export async function insertPayment({ user_id, payment_id, plan, amount }) {
  const res = await fetch(rest('payments'), {
    method: 'POST',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify({ user_id, payment_id, plan, amount, status: 'pending' }),
  });
  if (!res.ok) throw new Error(`insertPayment ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0];
}

export async function getPayment(payment_id) {
  const res = await fetch(
    rest(`payments?payment_id=eq.${encodeURIComponent(payment_id)}&select=*`),
    { headers: headers() }
  );
  if (!res.ok) throw new Error(`getPayment ${res.status}`);
  const rows = await res.json();
  return rows[0] || null;
}

export async function markPayment(payment_id, fields) {
  const res = await fetch(rest(`payments?payment_id=eq.${encodeURIComponent(payment_id)}`), {
    method: 'PATCH',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error(`markPayment ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0];
}

// ── auth (création de compte côté serveur, sans email) ─────────────
// Crée un utilisateur Auth DÉJÀ confirmé via l'API admin (service_role).
// `email_confirm:true` → aucun email de confirmation n'est envoyé et le
// compte peut se connecter immédiatement (accès instantané à l'essai gratuit).
// Retourne { id, email } en cas de succès, { exists:true } si l'email existe
// déjà, ou { error } sinon.
export async function adminCreateConfirmedUser({ email, password }) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (res.ok && data && data.id) return { id: data.id, email: data.email };
  const msg = String(data?.msg || data?.error_description || data?.error || data?.message || '').toLowerCase();
  if (res.status === 422 || msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
    return { exists: true };
  }
  return { error: `adminCreateConfirmedUser ${res.status}: ${JSON.stringify(data).slice(0, 200)}` };
}

// ── auth (vérif identité côté serveur) ─────────────────────────────
// Récupère un utilisateur Auth par id (service_role) → { id, email } ou null.
export async function getAuthUser(user_id) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${encodeURIComponent(user_id)}`, { headers: headers() });
  if (!res.ok) return null;
  const u = await res.json().catch(() => null);
  return (u && u.id) ? { id: u.id, email: u.email } : null;
}

// ── auth (vérif mot de passe côté serveur) ──────────────────────────
// Auto-réparation d'un compte Auth "orphelin" : créé lors d'une tentative
// d'inscription précédente où la création du compte a réussi mais
// l'activation du membre a échoué juste après (ex. migration SQL manquante,
// erreur transitoire). Si le mot de passe fourni correspond bien, on peut
// reprendre l'activation au lieu de bloquer l'utilisateur avec "compte déjà
// existant" pour toujours. Retourne { id, email } si les identifiants sont
// valides, sinon null.
export async function verifyPassword({ email, password }) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return (data && data.user && data.user.id) ? { id: data.user.id, email: data.user.email } : null;
}

// ── members ───────────────────────────────────────────────────────
export async function getMember(user_id) {
  const res = await fetch(
    rest(`members?user_id=eq.${encodeURIComponent(user_id)}&select=user_id,actif,plan`),
    { headers: headers() }
  );
  if (!res.ok) throw new Error(`getMember ${res.status}`);
  return (await res.json())[0] || null;
}

// Crée la ligne membre si absente (à l'inscription), sinon ne casse rien.
// NB : members.user_id n'a pas de contrainte unique → pas d'upsert PostgREST ;
// on vérifie l'existence puis INSERT/PATCH. `plan` est mappé sur la
// nomenclature de stockage (toDbPlan) ; `email` requis par le schéma.
export async function upsertMember({ user_id, email, plan, actif = false, messages_restants = 0, ai_choice = 'chatgpt' }) {
  const payload = { plan: toDbPlan(plan), actif, messages_restants, ai_choice };
  if (email) payload.email = email;

  const existing = await getMember(user_id);
  const res = existing
    ? await fetch(rest(`members?user_id=eq.${encodeURIComponent(user_id)}`), {
        method: 'PATCH',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify(payload),
      })
    : await fetch(rest('members'), {
        method: 'POST',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify({ user_id, ...payload }),
      });
  if (!res.ok) throw new Error(`upsertMember ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0];
}

// Crée/active un membre ESSAI GRATUIT (freemium) — actif=true immédiatement,
// plan 'free', pool de tokens à zéro. JAMAIS de dégradation d'un abonné déjà
// actif et payant : si une ligne active existe avec un plan ≠ free, on la laisse
// telle quelle. Idempotent (rejouable à chaque tentative de signup).
export async function ensureFreeMember({ user_id, email }) {
  const existing = await getMember(user_id);
  if (existing && existing.actif && normalizePlan(existing.plan) !== 'free') {
    return existing; // abonné payant déjà actif → ne rien changer
  }
  // NB : on ne touche PAS aux colonnes tokens_pool_used / tokens_reset_at ici
  // (gérées paresseusement par getTokenPool) → la création du membre reste
  // robuste même si la migration token-pool n'est pas encore appliquée.
  const payload = {
    plan: toDbPlan('free'),
    actif: true,
    messages_restants: 0,
    messages_total: 0,
    ai_choice: 'chatgpt',
  };
  if (email) payload.email = email;

  const res = existing
    ? await fetch(rest(`members?user_id=eq.${encodeURIComponent(user_id)}`), {
        method: 'PATCH',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify(payload),
      })
    : await fetch(rest('members'), {
        method: 'POST',
        headers: headers({ Prefer: 'return=representation' }),
        body: JSON.stringify({ user_id, ...payload }),
      });
  if (!res.ok) throw new Error(`ensureFreeMember ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0];
}

// Active l'abonnement (paiement confirmé).
// Colonnes réelles de la table : date_expiration / date_activation (pas
// `subscription_end`), messages_total, plan en nomenclature de stockage.
export async function activateMember({ user_id, email, plan, messages_restants, subscription_end }) {
  const fields = {
    actif: true,
    plan: toDbPlan(plan),
    messages_restants,
    messages_total: messages_restants,
    date_activation: new Date().toISOString(),
    date_expiration: subscription_end,
  };
  if (email) fields.email = email;
  const res = await fetch(rest(`members?user_id=eq.${encodeURIComponent(user_id)}`), {
    method: 'PATCH',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error(`activateMember ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const rows = await res.json();
  return rows[0] || null;
}

// ── subscription_requests (mode manuel temporaire — EmailJS) ────────
// Enregistre une demande d'abonnement à traiter manuellement par Adil.
export async function insertSubscriptionRequest({ user_id, user_email, user_name, plan, amount }) {
  const res = await fetch(rest('subscription_requests'), {
    method: 'POST',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify({ user_id, user_email, user_name, plan, amount, status: 'pending' }),
  });
  if (!res.ok) throw new Error(`insertSubscriptionRequest ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0];
}

// Liste les demandes (admin), les plus récentes d'abord.
export async function listSubscriptionRequests(limit = 200) {
  const res = await fetch(
    rest(`subscription_requests?select=*&order=created_at.desc&limit=${encodeURIComponent(limit)}`),
    { headers: headers() }
  );
  if (!res.ok) throw new Error(`listSubscriptionRequests ${res.status}`);
  return await res.json();
}

// Met à jour le statut d'une demande (admin). Renseigne les timestamps utiles.
export async function updateSubscriptionRequest(id, status, notes) {
  const fields = { status };
  if (status === 'contacted') fields.contacted_at = new Date().toISOString();
  if (status === 'activated') fields.activated_at = new Date().toISOString();
  if (typeof notes === 'string') fields.notes = notes;
  const res = await fetch(rest(`subscription_requests?id=eq.${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: headers({ Prefer: 'return=representation' }),
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error(`updateSubscriptionRequest ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (await res.json())[0] || null;
}
