// ════════════════════════════════════════════════════════════════
// api/files/extract.js — Extraction de contenu de fichiers uploadés
//
// Reçoit { filename, file_base64 } (le front encode le fichier en
// base64). Authentification Supabase requise, mais PAS de gating
// Pro/Expert ni de décrément de quota premium : l'extraction est une
// opération d'ENTRÉE (lecture), disponible à tous les paliers.
//
// Réutilise lib/fileExtract.mjs (Excel/CSV/PDF/Word/PowerPoint).
// ════════════════════════════════════════════════════════════════

import { getBearer, getUser } from '../../lib/auth.mjs';
import {
  extractFile, sanitizeFilename, getExtension, ALLOWED_EXTENSIONS, MAX_FILE_SIZE,
} from '../../lib/fileExtract.mjs';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '15mb' } } };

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
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée' });

  const user = await getUser(getBearer(req));
  if (!user) return sendJson(res, 401, { error: 'Non authentifié' });

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }

  const filename = String(body.filename || body.file_name || '').trim();
  const fileBase64 = String(body.file_base64 || body.fileBase64 || '');
  if (!filename || !fileBase64) {
    return sendJson(res, 400, { error: 'filename et file_base64 requis.' });
  }

  const ext = getExtension(filename);
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return sendJson(res, 400, { error: `Extension non supportée (.${ext || '?'}). Formats acceptés : ${ALLOWED_EXTENSIONS.join(', ')}.` });
  }

  let buffer;
  try {
    buffer = Buffer.from(fileBase64, 'base64');
  } catch {
    return sendJson(res, 400, { error: 'Contenu base64 invalide.' });
  }
  if (!buffer.length) return sendJson(res, 400, { error: 'Fichier vide.' });
  if (buffer.length > MAX_FILE_SIZE) {
    return sendJson(res, 413, { error: `Fichier trop volumineux (max ${Math.floor(MAX_FILE_SIZE / 1024 / 1024)} Mo).` });
  }

  try {
    const result = await extractFile({ buffer, filename: sanitizeFilename(filename) });
    return sendJson(res, 200, result);
  } catch (e) {
    return sendJson(res, 500, { error: "Échec de l'extraction du fichier.", detail: String(e.message || e).slice(0, 300) });
  }
}
