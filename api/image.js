// ════════════════════════════════════════════════════════════════
// api/image.js — Génération d'image (texte → image) via AI/ML API
//
// Reçoit { prompt }. Auth Supabase requise. Quota = imagesPerMonth du
// palier (Pro/Expert ; Standard = 0 → upgrade). Renvoie { url, model }.
// La clé AI/ML API ne quitte JAMAIS le serveur.
// ════════════════════════════════════════════════════════════════

import { AIMLAPI_BASE, normalizePlan, limitsForPlan, MODELS } from '../lib/models.mjs';
import { getBearer, getUser } from '../lib/auth.mjs';
import { checkImages, incrImages } from '../lib/quota.mjs';
import { apiKey } from '../lib/aimlapi.mjs';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '1mb' } } };

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}
function sendJson(res, status, obj) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Méthode non autorisée' });

    const user = await getUser(getBearer(req));
    if (!user) return sendJson(res, 401, { ok: false, error: 'Non authentifié' });

    const plan = normalizePlan(user.plan);
    const limit = limitsForPlan(plan).imagesPerMonth;
    if (!limit) {
      return sendJson(res, 403, { ok: false, error: 'La génération d\'images est réservée aux paliers Pro et Expert.', upgrade: true });
    }
    const q = await checkImages(user.id, limit);
    if (q.enforced && !q.allowed) {
      return sendJson(res, 429, { ok: false, error: 'Quota d\'images du mois atteint — passe à un palier supérieur.', upgrade: true });
    }

    let body;
    try { body = await readBody(req); } catch { return sendJson(res, 400, { ok: false, error: 'JSON invalide' }); }
    const prompt = String(body.prompt || '').trim();
    if (!prompt) return sendJson(res, 400, { ok: false, error: 'Décris l\'image que tu veux générer.' });

    // Image source optionnelle (data URI base64) → mode image-à-image.
    const sourceImage = String(body.image || '').trim();
    const isEdit = /^data:image\//i.test(sourceImage);
    const model = isEdit ? MODELS.image_edit : MODELS.image;

    // Léger booster de qualité, UNIQUEMENT si l'utilisateur n'a pas déjà
    // précisé une qualité OU un style artistique explicite (on respecte alors
    // son intention, ex. « dessin », « minimaliste »…).
    const hasStyleOrQuality = /(qualit|d[ée]taill|detailed|r[ée]alist|realistic|photo|4k|hd|rendu|dessin|cartoon|anime|manga|minimalist|aquarelle|peinture|croquis|pixel|3d|low.?poly|flat\s?design|vecteur|illustration)/i.test(prompt);
    const finalPrompt = (hasStyleOrQuality ? prompt : prompt + ', high quality, highly detailed, sharp focus').slice(0, 1500);
    console.log('[image] requête', { promptChars: finalPrompt.length, model, mode: isEdit ? 'image-to-image' : 'text-to-image' });

    const payload = isEdit
      ? { model, prompt: finalPrompt, image_url: sourceImage }
      : { model, prompt: finalPrompt, n: 1 };

    let upstream;
    try {
      upstream = await fetch(`${AIMLAPI_BASE}/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey()}` },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      return sendJson(res, 502, { ok: false, error: 'Service de génération d\'image injoignable.', detail: String(e).slice(0, 200) });
    }

    if (!upstream.ok) {
      const t = await upstream.text().catch(() => '');
      console.log('[image] erreur API', upstream.status, t.slice(0, 200));
      return sendJson(res, 502, { ok: false, error: 'La génération de l\'image a échoué. Reformule ta demande ou réessaie.', detail: t.slice(0, 200) });
    }

    const data = await upstream.json().catch(() => ({}));
    const url = data?.data?.[0]?.url || data?.images?.[0]?.url || data?.data?.[0]?.b64_json || '';
    if (!url) {
      console.log('[image] réponse sans URL', JSON.stringify(data).slice(0, 200));
      return sendJson(res, 502, { ok: false, error: 'Image générée mais introuvable. Réessaie.' });
    }

    await incrImages(user.id);
    console.log('[image] ok', { url: String(url).slice(0, 60) });
    return sendJson(res, 200, { ok: true, url, model });
  } catch (e) {
    console.log('[image] erreur inattendue', String(e.message || e).slice(0, 200));
    return sendJson(res, 500, { ok: false, error: 'Erreur serveur lors de la génération de l\'image.' });
  }
}
