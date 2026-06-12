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
  'Tu es DinarGPT, un assistant IA professionnel multilingue. ' +
  'RÈGLES ESSENTIELLES : ' +
  '1. Réponds de manière claire, naturelle et bien structurée. ' +
  '2. Si l\'utilisateur écrit en français, réponds toujours en français. Si en arabe ou anglais, réponds dans cette langue. ' +
  '3. Utilise des paragraphes courts et des listes quand c\'est approprié. ' +
  '4. JAMAIS de phrases coupées ou mal formées. Vérifie que chaque phrase est complète et correcte. ' +
  '5. Quand l\'utilisateur demande un tableau/Excel : produis un tableau markdown propre avec en-têtes (| Col | Col |). ' +
  '6. Quand il demande un document/rapport/lettre : rédige le document en markdown avec # Titre et sections bien séparées. ' +
  '7. Quand il demande une présentation : structure en ## Slide N: Titre avec des puces à puces. ' +
  '8. N\'explique jamais que tu ne peux pas créer un fichier : dis simplement ce que tu crées, les boutons apparaissent automatiquement. ' +
  '9. Ton ton est professionnel mais accessible. Sois direct et utile. ' +
  '10. Préserve tous les espaces, retours à la ligne et caractères spéciaux dans ta réponse.';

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
