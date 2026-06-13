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
  // Filet de sécurité : QUELLE QUE SOIT l'erreur (y compris une exception
  // inattendue non prévue ci-dessous), on renvoie toujours du JSON propre
  // au front — jamais une page d'erreur HTML générique du serveur.
  try {
    if (req.method !== 'POST') return sendJson(res, 405, { ok: false, error: 'Méthode non autorisée', step: 'extract' });

    const user = await getUser(getBearer(req));
    if (!user) return sendJson(res, 401, { ok: false, error: 'Non authentifié', step: 'extract' });

    let body;
    try { body = await readBody(req); } catch { return sendJson(res, 400, { ok: false, error: 'JSON invalide', step: 'extract' }); }

    const filename = String(body.filename || body.file_name || '').trim();
    const fileBase64 = String(body.file_base64 || body.fileBase64 || '');
    const blobUrl = String(body.blob_url || body.blobUrl || '');
    if (!filename || (!fileBase64 && !blobUrl)) {
      return sendJson(res, 400, { ok: false, error: 'filename et (file_base64 ou blob_url) requis.', step: 'extract' });
    }

    const ext = getExtension(filename);
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      return sendJson(res, 400, { ok: false, error: `Extension non supportée (.${ext || '?'}). Formats acceptés : ${ALLOWED_EXTENSIONS.join(', ')}.`, step: 'extract' });
    }

    // Deux sources possibles :
    //  - blob_url : gros fichier déjà uploadé vers Vercel Blob → on le télécharge.
    //  - file_base64 : petit fichier dans le corps de la requête (chemin direct).
    let buffer;
    let cleanupBlobUrl = null;
    if (blobUrl) {
      // Garde-fou SSRF : on ne télécharge QUE depuis le Blob store Vercel.
      let host = '';
      try { host = new URL(blobUrl).host; } catch { return sendJson(res, 400, { ok: false, error: 'URL de fichier invalide.', step: 'extract' }); }
      if (!host.endsWith('.blob.vercel-storage.com')) {
        return sendJson(res, 400, { ok: false, error: 'URL de fichier non autorisée.', step: 'extract' });
      }
      try {
        const r = await fetch(blobUrl);
        if (!r.ok) return sendJson(res, 502, { ok: false, error: 'Téléchargement du fichier depuis le stockage échoué.', step: 'extract' });
        buffer = Buffer.from(await r.arrayBuffer());
        cleanupBlobUrl = blobUrl; // supprimé après extraction (réussie ou non)
      } catch {
        return sendJson(res, 502, { ok: false, error: 'Téléchargement du fichier depuis le stockage échoué.', step: 'extract' });
      }
    } else {
      try {
        buffer = Buffer.from(fileBase64, 'base64');
      } catch {
        return sendJson(res, 400, { ok: false, error: 'Contenu base64 invalide.', step: 'extract' });
      }
    }
    if (!buffer.length) return sendJson(res, 400, { ok: false, error: 'Fichier vide.', step: 'extract' });
    if (buffer.length > MAX_FILE_SIZE) {
      return sendJson(res, 413, { ok: false, error: `Fichier trop volumineux (max ${Math.floor(MAX_FILE_SIZE / 1024 / 1024)} Mo).`, step: 'extract' });
    }

    // Nettoyage best-effort du blob temporaire (ne bloque jamais la réponse).
    const cleanupBlob = async () => {
      if (!cleanupBlobUrl) return;
      try { const { del } = await import('@vercel/blob'); await del(cleanupBlobUrl); }
      catch (e) { console.log('[extract] suppression blob échouée', String(e?.message || e).slice(0, 120)); }
    };

    console.log('[extract] file received', filename, buffer.length);
    console.log('[extract] mime/type/size', { ext, mime: req.headers['content-type'] || 'inconnu', size: buffer.length });

    try {
      const result = await extractFile({ buffer, filename: sanitizeFilename(filename) });
      await cleanupBlob();
      return sendJson(res, 200, result);
    } catch (e) {
      await cleanupBlob();
      console.log('[extract] échec extraction', String(e.message || e).slice(0, 300));
      return sendJson(res, 500, { ok: false, error: "Échec de l'extraction du fichier.", detail: String(e.message || e).slice(0, 300), step: 'extract' });
    }
  } catch (e) {
    console.log('[extract] erreur inattendue', String(e.message || e).slice(0, 300));
    return sendJson(res, 500, { ok: false, error: "Erreur serveur inattendue lors de l'extraction.", detail: String(e.message || e).slice(0, 300), step: 'extract' });
  }
}
