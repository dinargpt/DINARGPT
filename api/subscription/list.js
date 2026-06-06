// ════════════════════════════════════════════════════════════════
// api/subscription/list.js — Admin : liste des demandes d'abonnement
// POST { password }  → { success, rows }
// Protégé par la variable d'environnement ADMIN_PASSWORD (serveur).
// ════════════════════════════════════════════════════════════════

import { listSubscriptionRequests } from '../../lib/supabaseAdmin.mjs';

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
function checkAdmin(password) {
  const expected = process.env.ADMIN_PASSWORD;
  return !!expected && typeof password === 'string' && password === expected;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return json(res, 405, { error: 'Méthode non autorisée' });

  let body;
  try { body = await readBody(req); } catch { return json(res, 400, { error: 'JSON invalide' }); }

  if (!checkAdmin(body.password)) return json(res, 401, { error: 'Accès refusé' });

  try {
    const rows = await listSubscriptionRequests(300);
    return json(res, 200, { success: true, rows });
  } catch (e) {
    return json(res, 500, { error: 'Lecture impossible', detail: String(e.message || e).slice(0, 300) });
  }
}
