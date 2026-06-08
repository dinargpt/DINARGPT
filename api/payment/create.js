// ════════════════════════════════════════════════════════════════
// api/payment/create.js — Crée un paiement SlickPay (palier choisi)
// POST { plan }  + Authorization: Bearer <token Supabase>
// → { success, checkout_url, payment_id }
// ════════════════════════════════════════════════════════════════

import { getBearer, getUser } from '../../lib/auth.mjs';
import { normalizePlan, priceForPlan, PLAN_PRICES } from '../../lib/models.mjs';
import { createInvoice } from '../../lib/slickpay.mjs';
import { getMember, upsertMember, insertPayment } from '../../lib/supabaseAdmin.mjs';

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

  // Feature flag : paiements en standby tant que PAYMENTS_ENABLED !== "true".
  // 403 immédiat → aucune facture SlickPay n'est créée.
  if (process.env.PAYMENTS_ENABLED !== 'true') {
    return json(res, 403, { error: 'Paiements désactivés', disabled: true });
  }

  const user = await getUser(getBearer(req));
  if (!user) return json(res, 401, { error: 'Non authentifié' });

  let body;
  try { body = await readBody(req); } catch { return json(res, 400, { error: 'JSON invalide' }); }

  const plan = normalizePlan(body.plan);
  if (!VALID_PLANS.has(plan)) {
    return json(res, 400, { error: 'Palier invalide (standard | pro | expert)' });
  }
  const amount = priceForPlan(plan); // montant fixé côté serveur, jamais par le client
  if (!amount) return json(res, 400, { error: 'Tarif introuvable pour ce palier' });

  const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dinargpt.com').replace(/\/+$/, '');

  try {
    // Assure l'existence de la ligne membre SANS toucher un abonné déjà actif.
    const existing = await getMember(user.id);
    if (!existing) {
      await upsertMember({ user_id: user.id, email: user.email, plan, actif: false, messages_restants: 0 });
    }

    const invoice = await createInvoice({
      amount,
      returnUrl: `${SITE}/api/payment/success`,
      webhookUrl: `${SITE}/api/payment/webhook`,
      name: user.email ? user.email.split('@')[0] : 'Client DinarGPT',
      email: user.email,
      itemName: `Abonnement DinarGPT ${plan.charAt(0).toUpperCase() + plan.slice(1)} - 1 mois`,
    });

    if (!invoice.id || !invoice.url) {
      return json(res, 502, { error: 'Réponse SlickPay inattendue (id/url manquant)' });
    }

    await insertPayment({ user_id: user.id, payment_id: invoice.id, plan, amount });

    return json(res, 200, { success: true, checkout_url: invoice.url, payment_id: invoice.id });
  } catch (e) {
    return json(res, 500, { error: 'Échec création du paiement', detail: String(e.message || e).slice(0, 300) });
  }
}
