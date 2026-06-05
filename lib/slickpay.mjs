// ════════════════════════════════════════════════════════════════
// lib/slickpay.mjs — Accès SlickPay API v2 (clés serveur uniquement)
//
// Variables d'env Vercel : slickpaypublic, slickpayprivate, SLICKPAY_BASE_URL
// Endpoint confirmé : POST {BASE}/users/invoices  (Bearer = clé publique)
//   doc : https://developers.slick-pay.com/invoices/create
// ⚠️ Le format exact de certains champs (statut de vérification) peut
//    devoir être ajusté au premier test réel — cf. verifyInvoice().
// ════════════════════════════════════════════════════════════════

function baseUrl() {
  let b = (process.env.SLICKPAY_BASE_URL || 'https://devapi.slick-pay.com/api/v2').replace(/\/+$/, '');
  // Robustesse : la variable d'env peut être sans le préfixe /api/v2
  if (!/\/api\/v\d+$/.test(b)) b += '/api/v2';
  return b;
}
function publicKey() {
  const k = process.env.slickpaypublic || process.env.SLICKPAY_PUBLIC_KEY;
  if (!k) throw new Error('slickpaypublic manquante (variable d\'environnement)');
  return k;
}

// Crée une facture/paiement → renvoie { id, url } (url = redirection SATIM)
export async function createInvoice({ amount, returnUrl, webhookUrl, email, firstname, lastname, phone, address, itemName }) {
  const body = {
    amount,
    url: returnUrl,                 // URL de retour après paiement
    ...(webhookUrl ? { webhook_url: webhookUrl } : {}),
    firstname: firstname || (email ? email.split('@')[0] : 'Client'),
    lastname: lastname || 'DinarGPT',
    email,
    phone: phone || '0000000000',
    address: address || 'Algérie',
    items: [{ name: itemName || 'Abonnement DinarGPT', price: amount, quantity: 1 }],
  };

  const res = await fetch(`${baseUrl()}/users/invoices`, {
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
  // id et url de redirection
  return { id: String(data.id ?? data.invoice_id ?? data.data?.id), url: data.url ?? data.redirect_url ?? data.data?.url };
}

// Vérifie une facture par id → { paid, raw }
export async function verifyInvoice(id) {
  const res = await fetch(`${baseUrl()}/users/invoices/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${publicKey()}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`SlickPay verify ${res.status}: ${(data.message || '').slice(0, 200)}`);

  // Le paiement peut être indiqué de plusieurs façons selon l'API ;
  // on accepte les variantes connues (à confirmer au test réel).
  const node = data.data || data;
  const status = String(node.status ?? node.state ?? '').toLowerCase();
  const completed = node.completion === 1 || node.completed === 1 || node.completed === true;
  const paid = completed || ['completed', 'success', 'paid', 'confirmed', 'done'].includes(status);
  return { paid, status, raw: node };
}
