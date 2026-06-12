// ════════════════════════════════════════════════════════════════
// lib/quota.mjs — Quota par jour / par mois via Upstash Redis (REST)
//
// Lit UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.
// Compteurs :
//   user:{id}:premium:{YYYY-MM-DD}  → appels premium / jour
//   user:{id}:images:{YYYY-MM}      → générations d'image / mois
//
// Si Upstash n'est pas configuré, les fonctions se comportent en
// "fail-open" (aucun blocage) afin de ne JAMAIS casser le chat en prod
// tant que Redis n'est pas branché — le routage premium reste actif.
// ════════════════════════════════════════════════════════════════

import { Redis } from '@upstash/redis';

// Nettoie une variable d'env : retire un préfixe "NOM=" collé par erreur
// dans la valeur (cas vu en prod : UPSTASH_REDIS_REST_URL avait pour valeur
// littérale `UPSTASH_REDIS_REST_URL="https://..."`), les guillemets
// entourants et les espaces. Rend la config résiliente aux copier-coller.
function cleanEnv(name) {
  let v = process.env[name];
  if (v == null) return '';
  v = String(v).trim();
  const prefix = name + '=';
  if (v.startsWith(prefix)) v = v.slice(prefix.length).trim();
  if (v.length >= 2 &&
      ((v[0] === '"' && v[v.length - 1] === '"') ||
       (v[0] === "'" && v[v.length - 1] === "'"))) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

let _redisTried = false;
let _redis = null;
function redis() {
  if (_redisTried) return _redis;
  _redisTried = true;
  const url = cleanEnv('UPSTASH_REDIS_REST_URL');
  const token = cleanEnv('UPSTASH_REDIS_REST_TOKEN');
  if (!url || !token || !/^https?:\/\//i.test(url)) {
    return null; // non configuré / URL invalide → fail-open
  }
  try {
    _redis = new Redis({ url, token });
  } catch (e) {
    console.log('[quota] init Redis échouée, fail-open:', String(e.message || e).slice(0, 150));
    _redis = null;
  }
  return _redis;
}

function dayKey(userId) {
  const d = new Date().toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
  return `user:${userId}:premium:${d}`;
}
function monthKey(userId) {
  const m = new Date().toISOString().slice(0, 7); // YYYY-MM
  return `user:${userId}:images:${m}`;
}
// secondes restantes jusqu'à minuit UTC (TTL du compteur jour)
function secondsToEndOfDay() {
  const now = new Date();
  const end = new Date(now);
  end.setUTCHours(23, 59, 59, 999);
  return Math.max(60, Math.ceil((end - now) / 1000));
}
function secondsToEndOfMonth() {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return Math.max(60, Math.ceil((end - now) / 1000));
}

// Vérifie SANS incrémenter. → { allowed, used, limit }
// fail-open en cas d'erreur Redis (ne JAMAIS casser la génération/le chat).
export async function checkPremium(userId, limit) {
  const r = redis();
  if (!r) return { allowed: true, used: 0, limit, enforced: false };
  try {
    const used = Number((await r.get(dayKey(userId))) || 0);
    return { allowed: used < limit, used, limit, enforced: true };
  } catch (e) {
    console.log('[quota] checkPremium fail-open:', String(e.message || e).slice(0, 150));
    return { allowed: true, used: 0, limit, enforced: false };
  }
}

// Incrémente le compteur premium du jour (avec TTL). → nouveau total
export async function incrPremium(userId) {
  const r = redis();
  if (!r) return 0;
  try {
    const key = dayKey(userId);
    const total = await r.incr(key);
    if (total === 1) await r.expire(key, secondsToEndOfDay());
    return total;
  } catch (e) {
    console.log('[quota] incrPremium ignoré:', String(e.message || e).slice(0, 150));
    return 0;
  }
}

export async function checkImages(userId, limit) {
  const r = redis();
  if (!r) return { allowed: limit > 0, used: 0, limit, enforced: false };
  try {
    const used = Number((await r.get(monthKey(userId))) || 0);
    return { allowed: used < limit, used, limit, enforced: true };
  } catch (e) {
    console.log('[quota] checkImages fail-open:', String(e.message || e).slice(0, 150));
    return { allowed: limit > 0, used: 0, limit, enforced: false };
  }
}

export async function incrImages(userId) {
  const r = redis();
  if (!r) return 0;
  try {
    const key = monthKey(userId);
    const total = await r.incr(key);
    if (total === 1) await r.expire(key, secondsToEndOfMonth());
    return total;
  } catch (e) {
    console.log('[quota] incrImages ignoré:', String(e.message || e).slice(0, 150));
    return 0;
  }
}
