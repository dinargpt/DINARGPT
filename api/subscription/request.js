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
import { insertSubscriptionRequest, getMember, upsertMember, getAuthUser, ensureFreeMember, adminCreateConfirmedUser, verifyPassword } from '../../lib/supabaseAdmin.mjs';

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
  // ── ESSAI GRATUIT (freemium) ──────────────────────────────────────
  // plan 'free' → membre gratuit (100k tokens, tous les modèles), actif=true,
  // entrée directe dans l'app. Pas d'email équipe, pas de subscription_request.
  // Deux modes :
  //  1) compte EXISTANT (session ou userId+email vérifiés) → on l'active en free.
  //  2) NOUVEAU compte (email+password, sans session) → on le crée DÉJÀ confirmé
  //     côté serveur (adminCreateConfirmedUser : AUCUN email de confirmation,
  //     accès instantané) puis on l'active en free.
  if (String(body.plan).toLowerCase() === 'free' || normalizePlan(body.plan) === 'free') {
    try {
      // Compte EXISTANT (session ou userId+email vérifiés plus haut) → activation.
      if (user) {
        const m = await ensureFreeMember({ user_id: user.id, email: user.email });
        return json(res, 200, { success: true, free: true, created: false, actif: !!(m && m.actif) });
      }
      // Création de compte (mode freemium sans session)
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: 'Email invalide' });
      if (password.length < 8) return json(res, 400, { error: 'Mot de passe : minimum 8 caractères' });

      const created = await adminCreateConfirmedUser({ email, password });
      if (created.exists) {
        // Auto-réparation : ce compte Auth peut venir d'une tentative
        // précédente où la création a réussi mais l'activation du membre a
        // échoué juste après (ex. migration SQL manquante côté Supabase).
        // Si le mot de passe fourni correspond, on reprend l'activation au
        // lieu de bloquer l'utilisateur indéfiniment.
        const verified = await verifyPassword({ email, password });
        if (!verified) return json(res, 409, { error: 'Un compte existe déjà avec cet email.', exists: true });
        const m = await ensureFreeMember({ user_id: verified.id, email });
        return json(res, 200, { success: true, free: true, created: false, actif: !!(m && m.actif) });
      }
      if (!created.id) return json(res, 500, { error: 'Création du compte impossible', detail: (created.error || '').slice(0, 300) });

      const m = await ensureFreeMember({ user_id: created.id, email });
      return json(res, 200, { success: true, free: true, created: true, actif: !!(m && m.actif) });
    } catch (e) {
      return json(res, 500, { error: 'Activation de l\'essai gratuit impossible', detail: String(e.message || e).slice(0, 300) });
    }
  }

  // ── Paiements (standard | pro | expert) : nécessite une identité ──
  if (!user) return json(res, 401, { error: 'Non authentifié' });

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
