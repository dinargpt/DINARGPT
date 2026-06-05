// ════════════════════════════════════════════════════════════════
// lib/auth.mjs — Vérification de l'utilisateur Supabase côté serveur
//
// Le front envoie son access_token Supabase dans l'en-tête
//   Authorization: Bearer <token>
// On le valide auprès de Supabase puis on lit son palier (plan) dans
// la table `members` via RLS (le token de l'utilisateur).
//
// SUPABASE_URL / SUPABASE_ANON_KEY sont des valeurs PUBLIQUES (la clé
// anon est déjà exposée côté client par design). On les laisse en
// fallback en dur ici, surchargeables par variables d'env.
// ════════════════════════════════════════════════════════════════

const SUPABASE_URL =
  process.env.SUPABASE_URL || 'https://orxbgdqgewyrgmazopll.supabase.co';
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9yeGJnZHFnZXd5cmdtYXpvcGxsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzg4MDUxMDMsImV4cCI6MjA5NDM4MTEwM30.eBKDCKgpff9XMnFsUFVSoAULbKiQCQ-eAW4XhIF1RNg';

export function getBearer(req) {
  // Compatible Edge (Headers) et Node (req.headers objet)
  const h =
    (req.headers && typeof req.headers.get === 'function'
      ? req.headers.get('authorization')
      : req.headers && req.headers.authorization) || '';
  const m = /^Bearer\s+(.+)$/i.exec(h.trim());
  return m ? m[1] : null;
}

// Retourne { id, email, plan, actif } ou null si non authentifié.
export async function getUser(token) {
  if (!token) return null;

  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
    },
  });
  if (!userRes.ok) return null;
  const u = await userRes.json();
  if (!u || !u.id) return null;

  // Lecture du palier dans members (RLS : l'utilisateur lit sa propre ligne)
  let plan = 'standard';
  let actif = true;
  try {
    const mRes = await fetch(
      `${SUPABASE_URL}/rest/v1/members?user_id=eq.${u.id}&select=plan,actif`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: SUPABASE_ANON_KEY,
        },
      }
    );
    if (mRes.ok) {
      const rows = await mRes.json();
      if (Array.isArray(rows) && rows[0]) {
        if (rows[0].plan) plan = rows[0].plan;
        if (typeof rows[0].actif === 'boolean') actif = rows[0].actif;
      }
    }
  } catch (_) {
    /* on garde les valeurs par défaut */
  }

  return { id: u.id, email: u.email, plan, actif };
}
