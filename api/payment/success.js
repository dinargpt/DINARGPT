// ════════════════════════════════════════════════════════════════
// api/payment/success.js — URL de retour SlickPay (GET, redirection)
// Vérifie le paiement côté serveur puis active le compte, et redirige.
// (Le webhook reste le filet de sécurité si l'utilisateur ne revient pas.)
// ════════════════════════════════════════════════════════════════

import { confirmAndActivate } from '../../lib/payment.mjs';

function pickId(params) {
  for (const k of ['id', 'invoice', 'invoice_id', 'payment_id', 'pid']) {
    const v = params.get(k);
    if (v) return v;
  }
  return null;
}

export default async function handler(req, res) {
  const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'https://dinargpt.com').replace(/\/+$/, '');
  const redirect = (path) => { res.statusCode = 302; res.setHeader('Location', SITE + path); res.end(); };

  let params;
  try { params = new URL(req.url, SITE).searchParams; } catch { params = new URLSearchParams(); }
  const id = pickId(params);

  if (!id) {
    // Pas d'identifiant dans l'URL → le webhook activera ; on rassure l'utilisateur.
    return redirect('/login.html?payment=pending');
  }

  try {
    const r = await confirmAndActivate(id);
    if (r.ok) return redirect('/app.html?payment=success');
    if (r.reason === 'unpaid') return redirect('/login.html?payment=pending');
    return redirect('/login.html?payment=error');
  } catch {
    return redirect('/login.html?payment=error');
  }
}
