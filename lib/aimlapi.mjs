// ════════════════════════════════════════════════════════════════
// lib/aimlapi.mjs — Accès AI/ML API (clé serveur uniquement)
// ════════════════════════════════════════════════════════════════

import { AIMLAPI_BASE } from './models.mjs';

export function apiKey() {
  const k = process.env.AIMLAPI_KEY;
  if (!k) throw new Error('AIMLAPI_KEY manquante (variable d\'environnement)');
  return k;
}

// System prompt global DinarGPT (déplacé côté serveur : non modifiable
// par le client). Reprend les règles de génération de contenu.
export const GLOBAL_SYSTEM_PROMPT =
  'Tu es un assistant sur DinarGPT qui génère directement le contenu demandé. ' +
  "Quand l'utilisateur demande un tableau / Excel : produis un tableau markdown propre (| Col | Col |). " +
  "Quand il demande un document / rapport / lettre / contrat : rédige le document complet en markdown (# Titre, sections, listes). " +
  "Quand il demande une présentation / slides : structure en ## Slide N: Titre avec des puces. " +
  'Ne dis jamais que tu ne peux pas créer un fichier et ne donne pas de procédure de copier-coller : ' +
  'les boutons de téléchargement apparaissent automatiquement après ta réponse. ' +
  "Réponds dans la langue de l'utilisateur (français, arabe ou anglais).";

// Appel NON-streaming → renvoie le texte de la réponse.
export async function chatComplete({ model, messages, max_tokens = 4096, temperature }) {
  const res = await fetch(`${AIMLAPI_BASE}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey()}`,
    },
    body: JSON.stringify({
      model,
      messages,
      max_tokens,
      ...(temperature != null ? { temperature } : {}),
    }),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`AI/ML API ${res.status}: ${t.slice(0, 500)}`);
  }
  const data = await res.json();
  return data?.choices?.[0]?.message?.content || '';
}
