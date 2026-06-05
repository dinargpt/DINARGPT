// ════════════════════════════════════════════════════════════════
// lib/payment.mjs — Confirmation + activation (partagé success/webhook)
// ════════════════════════════════════════════════════════════════

import { verifyInvoice } from './slickpay.mjs';
import { getPayment, markPayment, activateMember } from './supabaseAdmin.mjs';
import { messagesForPlan, priceForPlan } from './models.mjs';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

// Vérifie le paiement auprès de SlickPay puis active le compte.
// Idempotent : si déjà 'success', ne réactive pas en double.
// → { ok, reason, plan, user_id }
export async function confirmAndActivate(payment_id) {
  if (!payment_id) return { ok: false, reason: 'missing_id' };

  const row = await getPayment(payment_id);
  if (!row) return { ok: false, reason: 'unknown_payment' };
  if (row.status === 'success') {
    return { ok: true, already: true, plan: row.plan, user_id: row.user_id };
  }

  let v;
  try { v = await verifyInvoice(payment_id); }
  catch (e) { return { ok: false, reason: 'verify_error', detail: String(e.message) }; }

  if (!v.paid) {
    await markPayment(payment_id, { status: row.status === 'failed' ? 'failed' : 'pending' }).catch(() => {});
    return { ok: false, reason: 'unpaid', status: v.status };
  }

  // Garde-fou : le montant payé doit correspondre au palier attendu.
  const expected = priceForPlan(row.plan);
  const paidAmount = Number(v.raw?.amount);
  if (expected && paidAmount && Math.round(paidAmount) !== expected) {
    return { ok: false, reason: 'amount_mismatch', expected, paid: paidAmount };
  }

  const subscription_end = new Date(Date.now() + MONTH_MS).toISOString();
  await activateMember({
    user_id: row.user_id,
    plan: row.plan,
    messages_restants: messagesForPlan(row.plan),
    subscription_end,
  });
  await markPayment(payment_id, { status: 'success', paid_at: new Date().toISOString(), subscription_end });

  return { ok: true, plan: row.plan, user_id: row.user_id, subscription_end };
}
