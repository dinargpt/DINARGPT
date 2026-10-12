// ════════════════════════════════════════════════════════════════
// lib/models.mjs — Map des modèles AI/ML API + routage intelligent
//
// ⚠️ Les IDENTIFIANTS de modèles ci-dessous doivent être vérifiés /
//    ajustés sur https://aimlapi.com/models (catalogue + endpoint
//    GET https://api.aimlapi.com/v1/models). C'est le SEUL endroit à
//    modifier pour changer un modèle sur tout le backend.
// ════════════════════════════════════════════════════════════════

export const AIMLAPI_BASE = 'https://api.aimlapi.com/v1';

// ── IDs de modèles (format AI/ML API — compatible OpenAI) ─────────
export const MODELS = {
  // Rapides / bon marché → utilisés par défaut
  fast_default:    'deepseek-chat',      // chat général, traduction courte, Q simples
  fast_gemini:     'gemini-2.5-flash',   // alternative rapide si l'utilisateur a choisi Gemini

  // Premium → analyse, code, contexte long, documents
  premium_claude:  'anthropic/claude-opus-5',   // Claude Opus 5 (catalogue AI/ML API confirmé)
  premium_gpt:     'openai/gpt-5.6-sol',        // GPT-5.6 Sol (flagship)
  premium_gemini:  'gemini-2.5-flash',
  premium_deepseek:'deepseek-reasoner',

  // Vision (analyse d'image jointe)
  vision_default:  'openai/gpt-5.6-sol',
  vision_claude:   'anthropic/claude-opus-5',
  vision_gemini:   'gemini-2.5-flash',

  // Génération d'image (texte → image) — FLUX 1.1 Pro : qualité réaliste
  // élevée (~$0.052/img). NB : 'dall-e-3' et 'flux-1.1-pro' = 404.
  image:           'flux-pro/v1.1',
  // Édition image → image (à partir d'une image jointe + consigne) — accepte
  // une image en base64 (data URI) via `image_url` (~$0.039/img, testé).
  image_edit:      'flux/dev/image-to-image',
};

const PREMIUM_SET = new Set([
  MODELS.premium_claude,
  MODELS.premium_gpt,
  MODELS.premium_gemini,
  MODELS.premium_deepseek,
  MODELS.vision_default,
  MODELS.vision_claude,
]);

export function isPremiumModel(id) {
  return PREMIUM_SET.has(id) || PREMIUM_CATALOG.has(id);
}

// ── Limites par palier (alignées sur config.js / §3-§4 du prompt) ─
// premiumPerDay : nb d'appels modèles premium autorisés par jour
// imagesPerMonth : nb de générations d'image par mois
export const PLAN_LIMITS = {
  // free : essai. Accès à TOUS les modèles ; le vrai garde-fou de coût est le
  // POOL de tokens (100k pondérés ≈ 0,20 $ max). premiumPerDay généreux pour
  // ne PAS dégrader l'essai avant l'épuisement du pool.
  free:     { premiumPerDay: 50,  imagesPerMonth: 0   },
  standard: { premiumPerDay: 2,   imagesPerMonth: 0   },
  pro:      { premiumPerDay: 20,  imagesPerMonth: 50  },
  expert:   { premiumPerDay: 100, imagesPerMonth: 200 },
};

// Prix mensuels (DZD) et compteur "messages" legacy par palier.
// ⚠️ Doit rester aligné avec config.js (plans). Source serveur pour
// la création de paiement (le client ne fixe jamais le montant).
export const PLAN_PRICES = {
  free:     0,
  standard: 990,
  pro:      3100,
  expert:   6000,
};
export const PLAN_MESSAGES = {
  free:     0,
  standard: 60,
  pro:      600,
  expert:   3000,
};

export function priceForPlan(plan) {
  return PLAN_PRICES[normalizePlan(plan)] ?? null;
}
export function messagesForPlan(plan) {
  return PLAN_MESSAGES[normalizePlan(plan)] ?? 0;
}

// Compat ascendante avec les anciens noms de plans en base
const PLAN_ALIASES = {
  starter:  'standard',
  business: 'expert',
  // les nouveaux noms se mappent sur eux-mêmes
  free:     'free',
  standard: 'standard',
  pro:      'pro',
  expert:   'expert',
};

export function normalizePlan(plan) {
  return PLAN_ALIASES[String(plan || '').toLowerCase()] || 'standard';
}

// Nomenclature de STOCKAGE en base (members.plan, contrainte members_plan_check).
// La base historique utilise les anciens noms → on mappe le plan canonique
// (standard|pro|expert) vers la valeur acceptée AVANT toute écriture.
// ⚠️ À confirmer : select pg_get_constraintdef(oid) from pg_constraint
//    where conname='members_plan_check';
// ⚠️ 'free' nécessite que la contrainte members_plan_check accepte la valeur
//    'free' (cf. docs/freemium.sql à exécuter UNE FOIS dans Supabase).
const DB_PLAN = { free: 'free', standard: 'starter', pro: 'pro', expert: 'business' };
export function toDbPlan(plan) {
  return DB_PLAN[normalizePlan(plan)] || 'starter';
}

export function limitsForPlan(plan) {
  return PLAN_LIMITS[normalizePlan(plan)] || PLAN_LIMITS.standard;
}

// ── POOL DE TOKENS PONDÉRÉ (marge 50% garantie) ───────────────────
// Principe : un seul pool affiché, mais chaque modèle le consomme à un
// rythme différent (poids = coût_réel ÷ coût_référence). Le pool est
// dimensionné sur un coût de RÉFÉRENCE de 2 $/1M tokens à marge 50%.
//   Budget = prix_DA × 50% ÷ 250 (DA/USD) ; pool = Budget ÷ 2$ × 1M.
//   → Standard 1M · Pro 3M · Expert 6M tokens.
// ⚠️ SOURCE DE VÉRITÉ pour la FACTURATION (côté serveur). config.js en
//    garde un MIROIR pour l'affichage uniquement (jamais pour facturer).
export const REFERENCE_COST_PER_1M = 2;        // $/1M tokens (dimensionnement du pool)
export const USD_TO_DZD = 250;
// free : 100 000 tokens PONDÉRÉS → coût max ≈ 0,20 $ par essai, quel que
// soit le modèle utilisé (la pondération MODEL_WEIGHTS garantit la marge).
export const TOKEN_POOL = { free: 100000, standard: 1000000, pro: 2000000, expert: 6000000 };

export function poolForPlan(plan) {
  return TOKEN_POOL[normalizePlan(plan)] ?? TOKEN_POOL.standard;
}

// Poids = coût_réel_modèle ÷ coût_référence (2 $/1M). Plus le modèle est
// cher, plus il consomme vite le pool. IDs exacts du catalogue + repli par
// motif (un nouvel ID inconnu tombe sur un poids prudent selon sa famille).
export const MODEL_WEIGHTS = {
  // Éco (DeepSeek, etc.)
  'deepseek-chat': 0.15,
  'deepseek-reasoner': 0.5,                          // R1 émet beaucoup de tokens → un peu plus
  'deepseek/deepseek-non-thinking-v3.2-exp': 0.15,
  // Flash / mini = référence (1.0)
  'gemini-2.5-flash': 1.0,
  'google/gemini-3-5-flash': 1.0,
  'openai/gpt-5-mini-2025-08-07': 1.0,              // legacy (conversations déjà créées)
  'openai/gpt-5.6-luna': 0.8,                       // GPT-5.6 Luna (rapide & éco, remplace 5 mini)
  // Haiku
  'claude-haiku-4-5': 2.0,
  // Gemini Pro
  'google/gemini-3-1-pro-preview': 4.0,
  // GPT-5 (legacy, conservé pour les conversations existantes) + vision GPT-4o
  'openai/gpt-5-1': 5.5,
  'openai/gpt-5-2': 5.5,
  'gpt-5-2025-08-07': 5.5,
  'gpt-4o-2024-11-20': 5.5,
  // GPT-5.6 (actuels)
  'openai/gpt-5.6-terra': 7.8,                      // équilibré, remplace 5.1
  'openai/gpt-5.6-sol': 13.0,                       // flagship, remplace 5.2
  // Claude Sonnet
  'anthropic/claude-sonnet-4-6-20260218': 5.5,      // legacy
  'anthropic/claude-sonnet-5': 6.5,                 // actuel
  // Claude Opus (le plus cher)
  'claude-opus-4-8': 9.0,                           // legacy
  'anthropic/claude-opus-5': 16.3,                  // actuel
};

// Poids d'un modèle : map exacte d'abord, sinon repli par motif (prudent).
export function weightForModel(id) {
  const k = String(id || '');
  if (MODEL_WEIGHTS[k] != null) return MODEL_WEIGHTS[k];
  const s = k.toLowerCase();
  if (s.includes('opus')) return 16.3;
  if (s.includes('sonnet')) return 6.5;
  if (s.includes('gpt-4o')) return 5.5;
  if (s.includes('sol')) return 13.0;
  if (s.includes('terra')) return 7.8;
  if (s.includes('luna')) return 0.8;
  if (s.includes('gpt-5')) return s.includes('mini') ? 1.0 : 5.5;
  if (s.includes('haiku')) return 2.0;
  if (s.includes('gemini') && s.includes('pro')) return 4.0;
  if (s.includes('gemini')) return 1.0;            // flash/standard
  if (s.includes('deepseek')) return s.includes('reason') ? 0.5 : 0.15;
  return 1.0;                                       // inconnu → référence
}

// Tokens « pondérés » à déduire du pool pour un appel donné.
export function weightedTokens(model, totalTokens) {
  const n = Number(totalTokens) || 0;
  return Math.max(0, Math.round(n * weightForModel(model)));
}

// ── Détection vision (image jointe au format OpenAI) ──────────────
export function hasVision(messages) {
  return Array.isArray(messages) && messages.some(
    m => Array.isArray(m.content) && m.content.some(c => c && c.type === 'image_url')
  );
}

// ── Classifieur : décide du palier (premium vs rapide) ────────────
// Par défaut → rapide (DeepSeek). Premium seulement si la demande
// le justifie (fichier joint, code, document, contexte long…).
const PREMIUM_KEYWORDS = [
  'code', 'coder', 'fonction', 'function', 'debug', 'débogue', 'debogue',
  'analyse', 'analyser', 'rapport', 'document', 'contrat', 'juridique',
  'stratégie', 'strategie', 'business plan', 'powerpoint', 'présentation',
  'presentation', 'tableur', 'feuille de calcul', 'algorithme', 'architecture',
  'optimise', 'refactor', 'explique ce code', 'corrige ce', 'résume ce document',
  'resume ce document',
];

export function classifyTier({ text = '', hasAttachment = false, vision = false, historyChars = 0 } = {}) {
  if (vision || hasAttachment) return 'premium';
  const len = (text || '').length + historyChars;
  if (len > 1500) return 'premium';
  const lower = (text || '').toLowerCase();
  if (PREMIUM_KEYWORDS.some(k => lower.includes(k))) return 'premium';
  return 'fast';
}

// ── Sélection du modèle final ─────────────────────────────────────
// tier : 'fast' | 'premium'
// aiChoice : 'claude' | 'chatgpt' | 'gemini' | 'deepseek' (préférence user)
// vision : bool
export function pickModel({ tier, aiChoice = 'deepseek', vision = false } = {}) {
  if (vision) {
    if (aiChoice === 'claude') return MODELS.vision_claude;
    if (aiChoice === 'gemini') return MODELS.vision_gemini;
    return MODELS.vision_default;
  }
  if (tier === 'fast') {
    return aiChoice === 'gemini' ? MODELS.fast_gemini : MODELS.fast_default;
  }
  // premium
  switch (aiChoice) {
    case 'claude':   return MODELS.premium_claude;
    case 'chatgpt':  return MODELS.premium_gpt;
    case 'gemini':   return MODELS.premium_gemini;
    case 'deepseek': return MODELS.premium_deepseek;
    default:         return MODELS.premium_claude;
  }
}

// ── Variantes versionnées exposées dans le sélecteur (§4.2) ───────
// ⚠️ Ces IDs DOIVENT rester alignés avec config.js (MODELS_CATALOG).
//    Source de vérité serveur ici. À confirmer/ajuster sur la Model
//    Database AI/ML API si un ID est refusé.
const STD_MODELS = [
  'openai/gpt-5.6-luna',                       // GPT-5.6 Luna
  'claude-haiku-4-5',                          // Claude Haiku 4.5
  'google/gemini-3-5-flash',                   // Gemini 3 Flash
  'deepseek/deepseek-non-thinking-v3.2-exp',   // DeepSeek V3.2
];
const PRO_MODELS = [
  ...STD_MODELS,
  'openai/gpt-5.6-terra',                      // GPT-5.6 Terra
  'anthropic/claude-sonnet-5',                 // Claude Sonnet 5
  'google/gemini-3-1-pro-preview',             // Gemini 3 Pro
];
const EXPERT_MODELS = [
  ...PRO_MODELS,
  'openai/gpt-5.6-sol',                        // GPT-5.6 Sol
  'anthropic/claude-opus-5',                   // Claude Opus 5
  'deepseek-reasoner',                         // DeepSeek R1
];

// ── Gating par palier (§8) ────────────────────────────────────────
// free : accès à TOUS les modèles (= surensemble Expert). Le coût reste borné
// par le pool de 100k tokens pondérés (cf. TOKEN_POOL.free), pas par le gating.
export const PLAN_MODELS = { free: EXPERT_MODELS, standard: STD_MODELS, pro: PRO_MODELS, expert: EXPERT_MODELS };
export function isModelAllowedForPlan(plan, id) {
  const list = PLAN_MODELS[normalizePlan(plan)] || PLAN_MODELS.standard;
  return list.includes(id);
}

// Tous les IDs du catalogue (expert = surensemble) — whitelist forceModel.
const CATALOG_IDS = new Set(EXPERT_MODELS);
export function isAllowedModel(id) {
  return CATALOG_IDS.has(id) || Object.values(MODELS).includes(id);
}

// ── Capacité vision ───────────────────────────────────────────────
// GPT / Claude / Gemini = multimodaux ; DeepSeek = texte seul.
export const VISION_CAPABLE = new Set([
  MODELS.vision_default, MODELS.vision_claude, MODELS.vision_gemini,
  MODELS.premium_claude, MODELS.premium_gemini, MODELS.premium_gpt, MODELS.fast_gemini,
  'openai/gpt-5.6-sol', 'openai/gpt-5.6-terra', 'openai/gpt-5.6-luna',
  'anthropic/claude-opus-5', 'anthropic/claude-sonnet-5', 'claude-haiku-4-5',
  'google/gemini-3-1-pro-preview', 'google/gemini-3-5-flash',
  // legacy (conversations déjà créées avec un ancien modèle)
  'openai/gpt-5-2', 'openai/gpt-5-1', 'openai/gpt-5-mini-2025-08-07',
  'claude-opus-4-8', 'anthropic/claude-sonnet-4-6-20260218',
]);
export function isVisionCapable(id) {
  return VISION_CAPABLE.has(id);
}

// Variantes « avancées » soumises au quota premium/jour (les éco = illimitées).
const PREMIUM_CATALOG = new Set([
  'openai/gpt-5.6-sol', 'openai/gpt-5.6-terra',
  'anthropic/claude-opus-5', 'anthropic/claude-sonnet-5',
  'google/gemini-3-1-pro-preview', 'deepseek-reasoner',
  // legacy (conversations déjà créées avec un ancien modèle)
  'openai/gpt-5-2', 'openai/gpt-5-1',
  'claude-opus-4-8', 'anthropic/claude-sonnet-4-6-20260218',
]);
