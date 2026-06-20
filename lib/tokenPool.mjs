// ════════════════════════════════════════════════════════════════
// lib/tokenPool.mjs — Pool de tokens MENSUEL pondéré (par utilisateur)
//
// Un seul pool affiché à l'utilisateur ; chaque modèle le consomme à un
// rythme différent (poids dans lib/models.mjs). Stocké dans Supabase
// (members.tokens_pool_used / members.tokens_reset_at) via la clé
// SERVICE ROLE. Compatible runtime EDGE (fetch + Date uniquement).
//
// FAIL-OPEN STRICT : toute erreur (Supabase indispo, colonnes absentes,
// réseau) → on n'enforce pas (le chat ne casse JAMAIS pour une question
// de comptage). La marge est protégée quand la DB répond ; sinon on log.
//
// Prérequis SQL (à exécuter une fois dans Supabase) :
//   alter table members
//     add column if not exists tokens_pool_used  bigint      not null default 0,
//     add column if not exists tokens_reset_at   timestamptz;
// ════════════════════════════════════════════════════════════════

import { poolForPlan } from './models.mjs';

const SUPABASE_URL =
  process.env.SUPABASE_URL || 'https://orxbgdqgewyrgmazopll.supabase.co';

function serviceKey() {
  return process.env.SUPABASE_SERVICE_ROLE_KEY || '';
}
function headers(extra = {}) {
  const k = serviceKey();
  return { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json', ...extra };
}
function rest(path) {
  return `${SUPABASE_URL}/rest/v1/${path}`;
}

// 1er jour du mois suivant (UTC) → date de renouvellement du pool.
function nextMonthISO() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
}

// Lit le pool de l'utilisateur, applique le renouvellement mensuel si la
// date est dépassée, et renvoie l'état. `prevUsed` permet ensuite de
// déduire sans relire (consumeTokenPool).
//   → { enforced, used, total, remaining, reset_at, allowed }
export async function getTokenPool(userId, plan) {
  const total = poolForPlan(plan);
  const k = serviceKey();
  if (!k) return { enforced: false, used: 0, total, remaining: total, reset_at: null, allowed: true };
  try {
    const res = await fetch(
      rest(`members?user_id=eq.${encodeURIComponent(userId)}&select=tokens_pool_used,tokens_reset_at`),
      { headers: headers() }
    );
    if (!res.ok) {
      // 400 = colonnes absentes (migration pas encore faite) → fail-open silencieux.
      return { enforced: false, used: 0, total, remaining: total, reset_at: null, allowed: true };
    }
    const rows = await res.json();
    const row = Array.isArray(rows) ? rows[0] : null;
    let used = Number(row?.tokens_pool_used || 0);
    let resetAt = row?.tokens_reset_at || null;

    // Renouvellement mensuel : date absente ou dépassée → on remet à zéro.
    if (!resetAt || new Date(resetAt).getTime() <= Date.now()) {
      used = 0;
      resetAt = nextMonthISO();
      // best-effort (ne bloque pas le chat si l'écriture échoue)
      fetch(rest(`members?user_id=eq.${encodeURIComponent(userId)}`), {
        method: 'PATCH',
        headers: headers({ Prefer: 'return=minimal' }),
        body: JSON.stringify({ tokens_pool_used: 0, tokens_reset_at: resetAt }),
      }).catch(() => {});
    }

    const remaining = Math.max(0, total - used);
    return { enforced: true, used, total, remaining, reset_at: resetAt, allowed: remaining > 0 };
  } catch (e) {
    console.log('[tokenPool] getTokenPool fail-open:', String(e?.message || e).slice(0, 150));
    return { enforced: false, used: 0, total, remaining: total, reset_at: null, allowed: true };
  }
}

// Déduit `weighted` tokens du pool (read-modify-write léger à partir de
// la valeur déjà lue au pré-contrôle → 1 seul PATCH). Best-effort.
export async function consumeTokenPool(userId, prevUsed, weighted) {
  const k = serviceKey();
  if (!k || !(weighted > 0)) return;
  const newUsed = Math.max(0, Number(prevUsed || 0)) + Math.round(weighted);
  try {
    await fetch(rest(`members?user_id=eq.${encodeURIComponent(userId)}`), {
      method: 'PATCH',
      headers: headers({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ tokens_pool_used: newUsed }),
    });
  } catch (e) {
    console.log('[tokenPool] consumeTokenPool ignoré:', String(e?.message || e).slice(0, 150));
  }
}
