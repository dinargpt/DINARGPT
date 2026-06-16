// ════════════════════════════════════════════════════════════════
// api/title.js — Titre de conversation intelligent (façon ChatGPT/Claude)
//
// Après le 1er échange, le client envoie le 1er message + la réponse ;
// un modèle rapide/éco (deepseek-chat) renvoie un titre court (3-6 mots).
// Best-effort : en cas d'échec, le client garde son titre de repli.
// ════════════════════════════════════════════════════════════════

import { getBearer, getUser } from '../lib/auth.mjs';
import { chatComplete } from '../lib/aimlapi.mjs';
import { MODELS } from '../lib/models.mjs';

export const config = { maxDuration: 15 };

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
function cleanTitle(s) {
  return String(s || '')
    .replace(/^\s*(titre\s*:?\s*)/i, '')
    .replace(/^["'«»\s]+|["'«».\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 60)
    .trim();
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée' });

  const user = await getUser(getBearer(req));
  if (!user) return sendJson(res, 401, { error: 'Non authentifié' });

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }
  const userMessage = String(body.userMessage || '').slice(0, 1500).trim();
  const aiMessage = String(body.aiMessage || '').slice(0, 1500).trim();
  const fallback = cleanTitle(userMessage) || 'Nouvelle conversation';
  if (!userMessage) return sendJson(res, 200, { title: fallback });

  try {
    const out = await chatComplete({
      model: MODELS.fast_default,
      max_tokens: 24,
      messages: [
        {
          role: 'system',
          content:
            'Tu génères un TITRE très court (3 à 6 mots maximum) résumant le sujet d\'une conversation. ' +
            'Règles : dans la langue du message, sans guillemets, sans ponctuation finale, sans emoji, ' +
            'pas de phrase complète. Réponds UNIQUEMENT par le titre, rien d\'autre.',
        },
        {
          role: 'user',
          content: `Message de l'utilisateur :\n${userMessage}\n\nDébut de réponse :\n${aiMessage}\n\nTitre court :`,
        },
      ],
    });
    const title = cleanTitle(out) || fallback;
    return sendJson(res, 200, { title });
  } catch (e) {
    console.log('[title] échec, fallback', String(e.message || e).slice(0, 150));
    return sendJson(res, 200, { title: fallback });
  }
}
