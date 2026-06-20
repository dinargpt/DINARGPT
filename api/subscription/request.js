// ════════════════════════════════════════════════════════════════
// api/subscription/request.js — Mode manuel temporaire (EmailJS)
// Enregistre une demande d'abonnement dans `subscription_requests`.
// POST { plan, user_name? }  + Authorization: Bearer <token Supabase>
// → { success, id }
//
// Le montant et l'email sont fixés CÔTÉ SERVEUR (le client ne les
// décide jamais). Sauvegarde via la clé service_role (RLS contournée).
// ════════════════════════════════════════════════════════════════

import { getBearer, getUser } from '../../lib/auth.mjs';
import { normalizePlan, priceForPlan } from '../../lib/models.mjs';
import { insertSubscriptionRequest, getMember, upsertMember, getAuthUser, ensureFreeMember } from '../../lib/supabaseAdmin.mjs';

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}
function json(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

const VALID_PLANS = new Set(['standard', 'pro', 'expert']);

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Méthode non autorisée' });

  let body;
  try { body = await readBody(req); } catch { return json(res, 400, { error: 'JSON invalide' }); }

  // Identité : soit via token Supabase (session), soit via userId+email du
  // corps VÉRIFIÉS auprès de l'API admin (cas signup confirmation-ON, sans session).
  let user = await getUser(getBearer(req));
  if (!user && body.userId && body.email) {
    const a = await getAuthUser(body.userId);
    if (a && a.email && a.email.toLowerCase() === String(body.email).toLowerCase()) user = a;
  }
  if (!user) return json(res, 401, { error: 'Non authentifié' });

  // ── ESSAI GRATUIT (freemium) ──────────────────────────────────────
  // plan 'free' → on crée/active immédiatement un membre gratuit (100k tokens,
  // accès à tous les modèles). Pas d'email équipe, pas de subscription_request
  // (ce flux est réservé aux paiements). actif=true → entrée directe dans l'app.
  if (normalizePlan(body.plan) === 'free' || String(body.plan).toLowerCase() === 'free') {
    try {
      const m = await ensureFreeMember({ user_id: user.id, email: user.email });
      return json(res, 200, { success: true, free: true, actif: !!(m && m.actif) });
    } catch (e) {
      return json(res, 500, { error: 'Activation de l\'essai gratuit impossible', detail: String(e.message || e).slice(0, 300) });
    }
  }

  const plan = normalizePlan(body.plan);
  if (!VALID_PLANS.has(plan)) {
    return json(res, 400, { error: 'Palier invalide (standard | pro | expert)' });
  }
  const amount = priceForPlan(plan); // montant fixé serveur, jamais par le client
  if (!amount) return json(res, 400, { error: 'Tarif introuvable pour ce palier' });

  // Nom : fourni par le client (faible enjeu), borné ; sinon dérivé de l'email.
  const fallbackName = user.email ? user.email.split('@')[0] : 'Client';
  const user_name = (typeof body.user_name === 'string' && body.user_name.trim())
    ? body.user_name.trim().slice(0, 120)
    : fallbackName;

  // Crée la ligne membre INACTIVE si absente (visible dans la table members
  // pour activation manuelle), SANS jamais toucher un abonné déjà actif.
  // Best effort : ne doit pas bloquer l'enregistrement de la demande.
  try {
    const existing = await getMember(user.id);
    if (!existing) {
      await upsertMember({ user_id: user.id, email: user.email, plan, actif: false, messages_restants: 0 });
    }
  } catch (e) {
    console.warn('upsertMember (request):', String(e.message || e));
  }

  try {
    const row = await insertSubscriptionRequest({
      user_id: user.id,
      user_email: user.email,
      user_name,
      plan,
      amount,
    });
    return json(res, 200, { success: true, id: row?.id || null });
  } catch (e) {
    return json(res, 500, { error: 'Enregistrement impossible', detail: String(e.message || e).slice(0, 300) });
  }
}
