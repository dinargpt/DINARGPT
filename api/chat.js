// ════════════════════════════════════════════════════════════════
// api/chat.js — Proxy de chat (streaming) vers AI/ML API
//
// • La clé AI/ML API ne quitte JAMAIS le serveur.
// • Vérifie l'utilisateur Supabase (token Bearer).
// • Route intelligemment le modèle (défaut DeepSeek ; premium si besoin).
// • Applique le quota premium / jour (Upstash). Si dépassé → bascule
//   DeepSeek en mode dégradé (en-tête X-DinarGPT-Degraded: 1).
// • Relaie le flux SSE tel quel au navigateur.
// ════════════════════════════════════════════════════════════════

import { AIMLAPI_BASE, MODELS, classifyTier, pickModel, isPremiumModel, hasVision, isAllowedModel, limitsForPlan, isModelAllowedForPlan, isVisionCapable, weightForModel, weightedTokens } from '../lib/models.mjs';
import { getBearer, getUser } from '../lib/auth.mjs';
import { checkPremium, incrPremium } from '../lib/quota.mjs';
import { getTokenPool, consumeTokenPool } from '../lib/tokenPool.mjs';
import { apiKey, GLOBAL_SYSTEM_PROMPT, chatComplete } from '../lib/aimlapi.mjs';
import { tavilySearch, buildSearchContext } from '../lib/webSearch.mjs';

export const config = { runtime: 'edge' };

function json(status, obj, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
  });
}

// ── Titre de conversation intelligent ──────────────────────────────
// Fusionné dans /api/chat (intent:'title') pour rester sous la limite de
// 12 fonctions serverless du plan. Modèle rapide/éco, sortie courte.
function cleanTitle(s) {
  return String(s || '')
    .replace(/^\s*(titre\s*:?\s*)/i, '')
    .replace(/^["'«»\s]+|["'«».\s]+$/g, '')
    .replace(/\s+/g, ' ').slice(0, 60).trim();
}
async function handleTitle(body) {
  const userMessage = String(body.userMessage || '').slice(0, 1500).trim();
  const aiMessage = String(body.aiMessage || '').slice(0, 1500).trim();
  const fallback = cleanTitle(userMessage) || 'Nouvelle conversation';
  if (!userMessage) return json(200, { title: fallback });
  try {
    const out = await chatComplete({
      model: MODELS.fast_default,
      max_tokens: 24,
      messages: [
        { role: 'system', content: 'Tu génères un TITRE très court (3 à 6 mots max) résumant le sujet d\'une conversation, dans la langue du message, sans guillemets, sans ponctuation finale, sans emoji. Réponds UNIQUEMENT par le titre.' },
        { role: 'user', content: `Message de l'utilisateur :\n${userMessage}\n\nDébut de réponse :\n${aiMessage}\n\nTitre court :` },
      ],
    });
    return json(200, { title: cleanTitle(out) || fallback });
  } catch (e) {
    return json(200, { title: fallback });
  }
}

export default async function handler(req) {
  if (req.method !== 'POST') return json(405, { error: 'Méthode non autorisée' });

  // — Auth —
  const token = getBearer(req);
  const user = await getUser(token);
  if (!user) return json(401, { error: 'Non authentifié' });
  if (!user.actif) return json(403, { error: 'Compte inactif' });

  // — Corps —
  let body;
  try { body = await req.json(); } catch { return json(400, { error: 'JSON invalide' }); }

  // Génération de titre (court-circuite le flux de chat).
  if (body && body.intent === 'title') return await handleTitle(body);

  const { messages = [], aiChoice = 'deepseek', agentPrompt = '', forceModel = null, webSearch = false, personalization = null } = body;
  if (!Array.isArray(messages) || messages.length === 0) {
    return json(400, { error: 'messages requis' });
  }

  // — Routage —
  const vision = hasVision(messages);
  const lastUser = [...messages].reverse().find(m => m.role === 'user');
  const lastText = typeof lastUser?.content === 'string'
    ? lastUser.content
    : (Array.isArray(lastUser?.content)
        ? (lastUser.content.find(c => c.type === 'text')?.text || '')
        : '');
  const historyChars = messages.reduce(
    (n, m) => n + (typeof m.content === 'string' ? m.content.length : 0), 0
  );
  const tier = classifyTier({ text: lastText, vision, historyChars });

  // Logs diagnostic (étape 5) — jamais de clé/secret, juste des métadonnées.
  const hasAttachment = vision || /^Fichier: /m.test(lastText);
  console.log('[chat] has attachment', hasAttachment, vision ? '(image)' : (hasAttachment ? '(office/texte)' : ''));
  if (hasAttachment) console.log('[chat] attachment chars', lastText.length);
  const requestedOutput = /\b(excel|xlsx|tableur)\b/i.test(lastText) ? 'excel'
    : /\b(powerpoint|pptx|présentation|presentation|slides?|diapo)\b/i.test(lastText) ? 'ppt'
    : /\b(word|docx|document|lettre|courrier|contrat|devis|rapport|cv)\b/i.test(lastText) ? 'word'
    : /\bpdf\b/i.test(lastText) ? 'pdf' : null;
  if (requestedOutput) console.log('[chat] requested output', requestedOutput);

  let model;
  if (forceModel && isAllowedModel(forceModel)) {
    // Gating par palier (§8) : modèle non autorisé → 403 propre + CTA upgrade
    if (!isModelAllowedForPlan(user.plan, forceModel)) {
      return json(403, { error: 'Ce modèle est réservé à un palier supérieur.', upgrade: true });
    }
    model = forceModel;
  } else {
    model = pickModel({ tier, aiChoice, vision });
  }

  // Filet vision : image jointe mais modèle sans vision → route vers le
  // modèle vision adapté (même marque si possible).
  if (vision && !isVisionCapable(model)) {
    model = pickModel({ tier: 'premium', aiChoice, vision: true });
  }

  // — Quota premium / jour (garde-fou de pic journalier) —
  let degraded = false;
  if (isPremiumModel(model)) {
    const limit = limitsForPlan(user.plan).premiumPerDay;
    const q = await checkPremium(user.id, limit);
    if (q.enforced && !q.allowed) {
      // Dépassé → bascule DeepSeek (mode dégradé) plutôt que bloquer net
      degraded = true;
      model = pickModel({ tier: 'fast', aiChoice, vision: false });
    } else {
      await incrPremium(user.id);
    }
  }

  // — Pool de tokens MENSUEL pondéré (protège la marge 50%) —
  // Pré-contrôle : pool épuisé → on bloque proprement (message clair).
  // Fail-open : si la DB ne répond pas / colonnes absentes → on n'enforce pas.
  const pool = await getTokenPool(user.id, user.plan);
  if (pool.enforced && !pool.allowed) {
    return json(402, {
      error: 'Quota mensuel de tokens atteint. Passe à un palier supérieur ou attends le renouvellement.',
      upgrade: true, poolExhausted: true,
      pool: { used: pool.used, total: pool.total, remaining: 0, reset_at: pool.reset_at },
    });
  }

  // — Recherche Web (Tavily) optionnelle —
  // Si activée par l'utilisateur ET clé configurée : on cherche sur la
  // dernière question, puis on injecte les résultats en contexte système
  // (le modèle répond en citant les sources). Best-effort : si la recherche
  // échoue ou n'est pas configurée, on poursuit le chat normalement.
  let searchContext = null;
  let webSearchUsed = false;
  if (webSearch && lastText) {
    try {
      const results = await tavilySearch(lastText, { maxResults: 5 });
      searchContext = buildSearchContext(lastText, results);
      webSearchUsed = !!searchContext;
    } catch (e) {
      console.log('[chat] recherche web échouée', String(e.message || e).slice(0, 200));
    }
  }

  // — Personnalisation utilisateur (#3 instructions + #10 mémoire) —
  // Texte fourni par l'utilisateur → injecté en contexte système. Borné en taille.
  let personalContext = null;
  if (personalization && typeof personalization === 'object') {
    const about = String(personalization.about || '').slice(0, 1500).trim();
    const style = String(personalization.style || '').slice(0, 1500).trim();
    const memory = String(personalization.memory || '').slice(0, 1500).trim();
    const parts = [];
    if (about) parts.push("À PROPOS DE L'UTILISATEUR :\n" + about);
    if (style) parts.push('STYLE DE RÉPONSE SOUHAITÉ (respecte-le) :\n' + style);
    if (memory) parts.push('À RETENIR (mémoire utilisateur) :\n' + memory);
    if (parts.length) personalContext = parts.join('\n\n');
  }

  // — System prompt (composé côté serveur) —
  const systemContent = (agentPrompt ? String(agentPrompt).slice(0, 4000) + ' ' : '') + GLOBAL_SYSTEM_PROMPT;
  const upstreamMessages = [{ role: 'system', content: systemContent }];
  if (personalContext) upstreamMessages.push({ role: 'system', content: personalContext });
  if (searchContext) upstreamMessages.push({ role: 'system', content: searchContext });
  upstreamMessages.push(...messages);

  // — Appel AI/ML API (streaming) —
  // include_usage : l'API ajoute un dernier chunk avec le décompte exact de
  // tokens → on l'intercepte pour déduire le pool pondéré (sans modifier le flux).
  let upstream;
  try {
    upstream = await fetch(`${AIMLAPI_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey()}`,
      },
      body: JSON.stringify({ model, messages: upstreamMessages, stream: true, stream_options: { include_usage: true } }),
    });
  } catch (e) {
    return json(502, { error: 'AI/ML API injoignable', detail: String(e).slice(0, 300) });
  }

  if (!upstream.ok || !upstream.body) {
    const t = await upstream.text().catch(() => '');
    return json(upstream.status || 502, { error: 'Erreur AI/ML API', detail: t.slice(0, 500) });
  }

  // Estimation de repli (si l'API ne renvoie pas `usage`) : input ≈ taille des
  // messages / 4 ; output ≈ caractères streamés / 4.
  const approxInputChars = upstreamMessages.reduce((n, m) => {
    if (typeof m.content === 'string') return n + m.content.length;
    if (Array.isArray(m.content)) return n + m.content.reduce((s, c) => s + (c?.text ? c.text.length : 0), 0);
    return n;
  }, 0);

  // TransformStream : relaie le flux INCHANGÉ au navigateur, capte `usage`, et
  // déduit le pool pondéré à la fin (best-effort, n'altère jamais la réponse).
  const dec = new TextDecoder();
  let usagePrompt = 0, usageCompletion = 0, usageTotal = 0, outChars = 0, tail = '';
  const meter = new TransformStream({
    transform(chunk, controller) {
      controller.enqueue(chunk); // passthrough strict
      try {
        const text = dec.decode(chunk, { stream: true });
        outChars += text.length;
        tail = (tail + text).slice(-6000);
        const mU = tail.match(/"usage"\s*:\s*\{[^}]*\}/);
        if (mU) {
          const seg = mU[0];
          const p = seg.match(/"prompt_tokens"\s*:\s*(\d+)/);
          const c = seg.match(/"completion_tokens"\s*:\s*(\d+)/);
          const t = seg.match(/"total_tokens"\s*:\s*(\d+)/);
          if (p) usagePrompt = Number(p[1]);
          if (c) usageCompletion = Number(c[1]);
          if (t) usageTotal = Number(t[1]);
        }
      } catch (_) { /* le comptage ne doit jamais casser le flux */ }
    },
    async flush() {
      try {
        let total = usageTotal || (usagePrompt + usageCompletion);
        if (!total) total = Math.round((approxInputChars + outChars) / 4); // repli
        const weighted = weightedTokens(model, total);
        if (pool.enforced) await consumeTokenPool(user.id, pool.used, weighted);
      } catch (_) { /* best-effort */ }
    },
  });

  return new Response(upstream.body.pipeThrough(meter), {
    status: 200,
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-DinarGPT-Model': model,
      'X-DinarGPT-Degraded': degraded ? '1' : '0',
      'X-DinarGPT-WebSearch': webSearchUsed ? '1' : '0',
      'X-DinarGPT-Weight': String(weightForModel(model)),
      'X-DinarGPT-Pool-Total': String(pool.total || 0),
      'X-DinarGPT-Pool-Used': String(pool.used || 0),
      'X-DinarGPT-Pool-Enforced': pool.enforced ? '1' : '0',
    },
  });
}
