// ════════════════════════════════════════════════════════════════
// api/payment/webhook.js — Webhook SlickPay (serveur-à-serveur)
// Reçoit une notification, re-vérifie le paiement auprès de SlickPay
// (donc sûr même si l'appel n'est pas signé) puis active le compte.
// ════════════════════════════════════════════════════════════════

import { confirmAndActivate } from '../../lib/payment.mjs';

async function readRaw(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}
function extractId(raw, url, site) {
  // Essaie JSON, puis query string
  try {
    const j = JSON.parse(raw);
    const cand = j.id ?? j.invoice_id ?? j.payment_id ?? j.data?.id ?? j.invoice?.id;
    if (cand) return String(cand);
  } catch { /* pas du JSON */ }
  try {
    const p = new URL(url, site).searchParams;
    for (const k of ['id', 'invoice', 'invoice_id', 'payment_id']) {
      if (p.get(k)) return p.get(k);
    }
  } catch { /* ignore */ }
  return null;
}

export default async function handler(req, res) {
  const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dinargpt.com').replace(/\/+$/, '');
  res.setHeader('Content-Type', 'application/json');

  const raw = req.method === 'POST' ? await readRaw(req).catch(() => '') : '';
  const id = extractId(raw, req.url, SITE);

  if (!id) { res.statusCode = 200; return res.end(JSON.stringify({ ok: false, reason: 'no_id' })); }

  try {
    const r = await confirmAndActivate(id);
    res.statusCode = 200;
    return res.end(JSON.stringify(r));
  } catch (e) {
    // 200 pour éviter les re-tentatives en boucle sur erreur transitoire de notre côté
    res.statusCode = 200;
    return res.end(JSON.stringify({ ok: false, reason: 'error', detail: String(e.message).slice(0, 200) }));
  }
}
