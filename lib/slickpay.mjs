// ════════════════════════════════════════════════════════════════
// lib/slickpay.mjs — Accès SlickPay API v2 (clés serveur uniquement)
//
// Variables d'env Vercel : slickpaypublic, slickpayprivate, SLICKPAY_BASE_URL
// Flux MARCHAND (encaissement SaaS) confirmé par le SDK officiel :
//   POST {BASE}/merchants/invoices   (Bearer = clé publique)
//   GET  {BASE}/merchants/invoices/{id}
// Champs requis (vérifiés en réel) : amount, url, name, email|phone, items.
// (Le flux users/invoices exige un compte bancaire `account` — pas adapté.)
//
// ⚠️ Prérequis côté compte SlickPay : un TPV (terminal SATIM) doit être
//    configuré, sinon l'API renvoie « merchant need to add there tpv account ».
//    La clé fournie est une clé PRODUCTION → SLICKPAY_BASE_URL doit viser
//    prodapi.slick-pay.com (le sandbox devapi exige une clé de test).
// ════════════════════════════════════════════════════════════════

function baseUrl() {
  let b = (process.env.SLICKPAY_BASE_URL || 'https://prodapi.slick-pay.com/api/v2').replace(/\/+$/, '');
  // Robustesse : la variable d'env peut être sans le préfixe /api/v2
  if (!/\/api\/v\d+$/.test(b)) b += '/api/v2';
  return b;
}
function publicKey() {
  const k = process.env.slickpaypublic || process.env.SLICKPAY_PUBLIC_KEY;
  if (!k) throw new Error('slickpaypublic manquante (variable d\'environnement)');
  return k;
}

// Crée une facture marchande → renvoie { id, url } (url = redirection SATIM)
export async function createInvoice({ amount, returnUrl, webhookUrl, name, email, phone, address, itemName }) {
  const body = {
    amount,
    url: returnUrl,                 // URL de retour après paiement
    ...(webhookUrl ? { webhook_url: webhookUrl } : {}),
    name: name || (email ? email.split('@')[0] : 'Client DinarGPT'),
    email,
    phone: phone || '0000000000',
    address: address || 'Algérie',
    items: [{ name: itemName || 'Abonnement DinarGPT', price: amount, quantity: 1 }],
  };

  const res = await fetch(`${baseUrl()}/merchants/invoices`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${publicKey()}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === 0 || data.success === false) {
    const msg = data.message || JSON.stringify(data.errors || data).slice(0, 300);
    throw new Error(`SlickPay create ${res.status}: ${msg}`);
  }
  return { id: String(data.id ?? data.invoice_id ?? data.data?.id), url: data.url ?? data.redirect_url ?? data.data?.url };
}

// Vérifie une facture marchande par id → { paid, status, raw }
export async function verifyInvoice(id) {
  const res = await fetch(`${baseUrl()}/merchants/invoices/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${publicKey()}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`SlickPay verify ${res.status}: ${(data.message || '').slice(0, 200)}`);

  // Le statut « payé » peut s'exprimer de plusieurs façons selon l'API ;
  // on accepte les variantes connues (à confirmer au 1er paiement réel).
  const node = data.data || data;
  const status = String(node.status ?? node.state ?? '').toLowerCase();
  const completed = node.completion === 1 || node.completed === 1 || node.completed === true;
  const paid = completed || ['completed', 'success', 'paid', 'confirmed', 'done'].includes(status);
  return { paid, status, raw: node };
}
