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

let _redis = null;
function redis() {
  if (_redis) return _redis;
  if (
    !process.env.UPSTASH_REDIS_REST_URL ||
    !process.env.UPSTASH_REDIS_REST_TOKEN
  ) {
    return null; // non configuré → fail-open
  }
  _redis = Redis.fromEnv();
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
export async function checkPremium(userId, limit) {
  const r = redis();
  if (!r) return { allowed: true, used: 0, limit, enforced: false };
  const used = Number((await r.get(dayKey(userId))) || 0);
  return { allowed: used < limit, used, limit, enforced: true };
}

// Incrémente le compteur premium du jour (avec TTL). → nouveau total
export async function incrPremium(userId) {
  const r = redis();
  if (!r) return 0;
  const key = dayKey(userId);
  const total = await r.incr(key);
  if (total === 1) await r.expire(key, secondsToEndOfDay());
  return total;
}

export async function checkImages(userId, limit) {
  const r = redis();
  if (!r) return { allowed: limit > 0, used: 0, limit, enforced: false };
  const used = Number((await r.get(monthKey(userId))) || 0);
  return { allowed: used < limit, used, limit, enforced: true };
}

export async function incrImages(userId) {
  const r = redis();
  if (!r) return 0;
  const key = monthKey(userId);
  const total = await r.incr(key);
  if (total === 1) await r.expire(key, secondsToEndOfMonth());
  return total;
}
