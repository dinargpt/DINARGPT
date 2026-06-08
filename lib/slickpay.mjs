// ════════════════════════════════════════════════════════════════
// lib/slickpay.mjs — Accès SlickPay API v2 (clés serveur uniquement)
//
// Variables d'env Vercel : slickpaypublic, SLICKPAY_ACCOUNT, SLICKPAY_BASE_URL
// Flux /users/invoices (PAS de TPV requis), vérifié en réel :
//   POST {BASE}/users/invoices   (Bearer = clé publique)
//   GET  {BASE}/users/invoices/{id}
// Champs requis : amount, url, firstname, lastname, email, phone, address,
//   account (= UUID du compte SlickPay, via GET /users/accounts), items.
// Réponse création : { success:1, id, invoice:{ url, serial, status, ... } }.
//
// ⚠️ `account` = l'UUID du compte (pas le RIB brut) sinon « Compte non trouvé ».
//    SLICKPAY_BASE_URL : prodapi.slick-pay.com (clé prod) / devapi (clé test).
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
// UUID du compte bancaire enregistré sur SlickPay (flux /users/invoices,
// pas de TPV requis). À récupérer via GET /users/accounts → champ `uuid`.
function account() {
  const a = process.env.SLICKPAY_ACCOUNT;
  if (!a) throw new Error('SLICKPAY_ACCOUNT manquante (uuid du compte SlickPay)');
  return a;
}

// Crée une facture (flux /users/invoices) → renvoie { id, url }.
// url = lien de paiement « Slick Link » (page hébergée SlickPay).
export async function createInvoice({ amount, returnUrl, webhookUrl, name, email, phone, address, itemName, firstname, lastname }) {
  // /users/invoices attend firstname + lastname (on éclate `name` si besoin).
  let fn = firstname, ln = lastname;
  if (!fn && !ln) {
    const b = name || (email ? email.split('@')[0] : 'Client');
    const parts = String(b).trim().split(/\s+/);
    fn = parts[0] || 'Client';
    ln = parts.slice(1).join(' ') || 'DinarGPT';
  }

  const body = {
    amount,
    url: returnUrl,                 // URL de retour après paiement
    ...(webhookUrl ? { webhook_url: webhookUrl } : {}),
    firstname: fn,
    lastname: ln,
    email,
    phone: phone || '0000000000',
    address: address || 'Algérie',
    account: account(),             // uuid du compte SlickPay (pas le RIB brut)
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
  const inv = data.invoice || data.data || data;
  return { id: String(data.id ?? inv.id), url: inv.url ?? data.url ?? data.redirect_url };
}

// Vérifie une facture par id → { paid, status, raw }
export async function verifyInvoice(id) {
  const res = await fetch(`${baseUrl()}/users/invoices/${encodeURIComponent(id)}`, {
    headers: { Accept: 'application/json', Authorization: `Bearer ${publicKey()}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`SlickPay verify ${res.status}: ${(data.message || '').slice(0, 200)}`);

  // Le statut « payé » peut s'exprimer de plusieurs façons selon l'API ;
  // on accepte les variantes connues (à confirmer au 1er paiement réel).
  const node = data.invoice || data.data || data;
  const status = String(node.status ?? node.state ?? '').toLowerCase();
  const completed = node.completion === 1 || node.completed === 1 || node.completed === true;
  const paid = completed || ['completed', 'success', 'paid', 'confirmed', 'done', 'payé', 'payée', 'complété', 'terminé'].includes(status);
  return { paid, status, raw: node };
}
