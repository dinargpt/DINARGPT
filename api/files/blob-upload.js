// ════════════════════════════════════════════════════════════════
// api/files/blob-upload.js — Émission de tokens d'upload Vercel Blob
//
// Le client (@vercel/blob/client → upload()) appelle CE point d'accès
// pour obtenir un token signé, PUIS envoie le fichier DIRECTEMENT à
// Vercel Blob. Le fichier ne transite donc JAMAIS par le corps d'une
// fonction serverless → on contourne la limite plateforme de ~4,5 Mo.
//
// Sécurité :
//  - le token Supabase voyage dans clientPayload, validé ici AVANT
//    d'émettre le token d'upload (utilisateur non connecté = refus) ;
//  - extension restreinte (mêmes formats que /api/files/extract) ;
//  - taille plafonnée à 10 Mo.
//
// Prérequis déploiement : un store Vercel Blob doit exister sur le
// projet (Dashboard → Storage → Blob), ce qui injecte automatiquement
// la variable d'env BLOB_READ_WRITE_TOKEN lue par le SDK.
// ════════════════════════════════════════════════════════════════

import { handleUpload } from '@vercel/blob/client';
import { getUser } from '../../lib/auth.mjs';

// Formats acceptés (alignés sur lib/fileExtract.mjs / extract.js). Inliné ici
// pour ne pas embarquer les libs lourdes d'extraction dans cette fonction.
const ALLOWED_EXTENSIONS = ['xlsx', 'xls', 'csv', 'pdf', 'docx', 'pptx'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo

function getExtension(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || '').trim());
  return m ? m[1].toLowerCase() : '';
}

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

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }

  try {
    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        // 1) Auth : le client passe son access_token Supabase dans clientPayload.
        let token = '';
        try { token = (JSON.parse(clientPayload || '{}').token) || ''; } catch { /* vide */ }
        const user = await getUser(token);
        if (!user) throw new Error('Non authentifié');

        // 2) Restriction de format (le nom de fichier = pathname).
        const ext = getExtension(pathname);
        if (!ALLOWED_EXTENSIONS.includes(ext)) {
          throw new Error(`Extension non supportée (.${ext || '?'}).`);
        }

        // 3) Token d'upload restreint : formats + taille + nom unique.
        return {
          allowedContentTypes: [
            'application/pdf',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',       // .xlsx
            'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
            'application/vnd.ms-excel', // .xls / .csv (variantes)
            'text/csv',
            'application/octet-stream', // navigateurs qui ne devinent pas le MIME
          ],
          maximumSizeInBytes: MAX_FILE_SIZE,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ userId: user.id }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        // Best-effort log (non bloquant). En prod, appelé par Vercel après upload.
        console.log('[blob-upload] terminé', blob?.pathname, blob?.url);
      },
    });

    return sendJson(res, 200, jsonResponse);
  } catch (e) {
    // handleUpload lève sur auth/format invalides → 400 propre côté client.
    return sendJson(res, 400, { error: String(e?.message || e) });
  }
}
