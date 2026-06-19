// ════════════════════════════════════════════════════════════════
// lib/fileThemes.mjs — Bibliothèque de THÈMES de design des fichiers
//
// Partagé par tous les générateurs (PPTX/Word/PDF/Excel). Le modèle
// choisit un thème selon la demande de l'utilisateur (champ spec.theme,
// soit un preset nommé, soit accent+mode sur-mesure). resolveTheme()
// renvoie une PALETTE complète de jetons réutilisés par chaque renderer.
//
// Jetons : BG, PANEL, INK, INK_SOFT, LINE, ACCENT, ACCENT_DK,
//          ACCENT_SOFT, ON_ACCENT, mode ('light' | 'dark').
// ════════════════════════════════════════════════════════════════

export const DEFAULT_ACCENT = '0B6E4F';

export function normHex(h, fb) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(h || '').trim());
  return m ? m[1].toUpperCase() : fb;
}
// Mélange linéaire a→b (t=0 → a, t=1 → b). Dérive teintes / accent foncé.
export function mixHex(a, b, t) {
  const pa = [0, 2, 4].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [0, 2, 4].map(i => parseInt(b.slice(i, i + 2), 16));
  return pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function luminance(hex) {
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
// Texte lisible SUR l'accent (noir si accent clair, blanc sinon).
function onAccentFor(hex) { return luminance(hex) > 0.62 ? '1A1A1A' : 'FFFFFF'; }

// ── Catalogue de presets (17) ─────────────────────────────────────
// Chaque preset fixe le mode + l'accent, et (optionnel) surcharge des
// jetons de fond/texte pour des ambiances riches (façon Claude).
export const THEMES = {
  // — Clairs —
  classic:   { mode: 'light', accent: '0B6E4F' },                                  // vert DinarGPT (défaut)
  report:    { mode: 'light', accent: '00A3E0', HEADER: '1E3A5F', PANEL: 'F2F6FA', INK: '1A2733', INK_SOFT: '5B6B7A', LINE: 'D9E2EC' }, // « Claude-level » bleu nuit + cyan (défaut Excel)
  modern:    { mode: 'light', accent: '4F46E5', PANEL: 'EEF2FF', LINE: 'E0E3F0' },  // indigo épuré
  corporate: { mode: 'light', accent: '1D4ED8' },                                  // bleu pro
  royal:     { mode: 'light', accent: '6D28D9' },                                  // violet
  crimson:   { mode: 'light', accent: 'B91C1C' },                                  // rouge élégant
  sunset:    { mode: 'light', accent: 'EA580C', BG: 'FFF7ED', PANEL: 'FFEADC', INK: '431407', INK_SOFT: '9A5B33', LINE: 'F6D9C0' }, // orange chaud
  emerald:   { mode: 'light', accent: '059669' },                                  // vert vif
  ocean:     { mode: 'light', accent: '0D9488' },                                  // turquoise
  rose:      { mode: 'light', accent: 'E11D48' },                                  // rose moderne
  slate:     { mode: 'light', accent: '475569', INK: '0F172A' },                   // gris minimaliste
  sepia:     { mode: 'light', accent: '92400E', BG: 'FBF7EF', PANEL: 'F1E8D8', INK: '3F3A33', INK_SOFT: '7A6E5A', LINE: 'E5D9C3' }, // papier crème
  mint:      { mode: 'light', accent: '10B981', BG: 'F0FDF4', PANEL: 'DCFCE7', INK: '064E3B', INK_SOFT: '3F7A63', LINE: 'BBF7D0' }, // frais
  gold:      { mode: 'light', accent: 'B45309', INK: '1C1917' },                   // premium doré
  // — Sombres —
  midnight:    { mode: 'dark', accent: '3B82F6' },                                                                             // bleu nuit
  noir:        { mode: 'dark', accent: 'D4AF37', BG: '0C0C0E', PANEL: '1A1A1F', INK: 'F5F5F5', INK_SOFT: 'A1A1AA', LINE: '2E2E36' }, // noir & or
  'forest-dark': { mode: 'dark', accent: '34D399', BG: '0B1F17', PANEL: '12362A', INK: 'E6F4EC', INK_SOFT: '8FB6A4', LINE: '1F4D3C' }, // vert profond
  'purple-dark': { mode: 'dark', accent: 'A78BFA', BG: '1A1030', PANEL: '2A1C4A', INK: 'F3EEFF', INK_SOFT: 'B7A6D9', LINE: '3B2A5E' }, // violet sombre
  carbon:      { mode: 'dark', accent: '22D3EE', BG: '18181B', PANEL: '27272A', INK: 'FAFAFA', INK_SOFT: 'A1A1AA', LINE: '3F3F46' }, // gris tech
};

// Alias fréquents (couleurs/intentions) → preset.
const ALIASES = {
  default: 'classic', vert: 'classic', green: 'classic',
  report: 'report', rapport: 'report', claude: 'report', 'claude-level': 'report', navy: 'report', cyan: 'report',
  moderne: 'modern', épuré: 'modern', epure: 'modern', indigo: 'modern', clean: 'modern',
  bleu: 'corporate', blue: 'corporate', pro: 'corporate', business: 'corporate',
  violet: 'royal', purple: 'royal',
  rouge: 'crimson', red: 'crimson',
  orange: 'sunset',
  turquoise: 'ocean', teal: 'ocean',
  gris: 'slate', gray: 'slate', minimal: 'slate', minimaliste: 'slate',
  creme: 'sepia', 'crème': 'sepia', papier: 'sepia',
  premium: 'gold', luxe: 'gold', dore: 'gold', 'doré': 'gold',
  dark: 'midnight', sombre: 'midnight', nuit: 'midnight', night: 'midnight',
  noir_or: 'noir', black: 'noir', elegant: 'noir', 'élégant': 'noir',
  tech: 'carbon',
};

// Bloc d'instructions à injecter dans les prompts système des générateurs,
// pour que le modèle choisisse un thème pertinent selon la demande.
export const THEME_PROMPT =
`Choisis un THÈME de design adapté à la DEMANDE, dans "theme" :
- soit un preset par nom : "theme": { "preset": "<nom>" }
- soit du sur-mesure : "theme": { "accent": "<hex 6 sans #>", "mode": "light|dark" }
Presets CLAIRS : classic (vert), report (bleu nuit + cyan, « rapport pro » par défaut),
modern (indigo épuré), corporate (bleu pro), royal (violet), crimson (rouge),
sunset (orange chaud), emerald (vert vif), ocean (turquoise), rose, slate (gris minimal),
sepia (papier crème), mint (frais), gold (premium doré).
Presets SOMBRES : midnight (bleu nuit), noir (noir & or, luxe), forest-dark (vert profond),
purple-dark (violet sombre), carbon (gris tech cyan).
Déduis du prompt : « moderne/épuré/clean » → modern ; couleur citée → preset/accent
correspondant ; « sombre/dark/nuit » → preset sombre ; « élégant/luxe » → noir ou gold ;
« corporate/pro » → corporate ou slate ; « doux/frais » → mint/ocean ; sinon classic.
AUCUN autre texte hors du JSON.`;

// ── Résolution : theme (string | objet) → palette complète ─────────
export function resolveTheme(theme = {}) {
  let t = theme;
  if (typeof theme === 'string') t = { preset: theme };
  t = t || {};

  const key = String(t.preset || t.name || '').toLowerCase().trim();
  const preset = THEMES[key] || THEMES[ALIASES[key]] || null;

  const mode = String(t.mode || (preset && preset.mode) || 'light').toLowerCase() === 'dark' ? 'dark' : 'light';
  const base = mode === 'dark'
    ? { BG: '0F172A', PANEL: '1E293B', INK: 'F1F5F9', INK_SOFT: '94A3B8', LINE: '334155' }
    : { BG: 'FFFFFF', PANEL: 'F4F6F8', INK: '1F2933', INK_SOFT: '52606D', LINE: 'E4E7EB' };

  if (preset) {
    for (const k of ['BG', 'PANEL', 'INK', 'INK_SOFT', 'LINE']) {
      if (preset[k]) base[k] = normHex(preset[k], base[k]);
    }
  }

  const accent = normHex(t.accent || (preset && preset.accent), DEFAULT_ACCENT);
  // HEADER = bandeau de titre fort (distinct de l'accent). Surchargeable par
  // preset/objet ; sinon dérivé en version foncée de l'accent. Utilisé surtout
  // par Excel (titre/sous-titre) mais disponible pour tous les renderers.
  const header = normHex(t.header || (preset && preset.HEADER), mixHex(accent, '000000', mode === 'dark' ? 0.30 : 0.45));
  return {
    mode,
    ...base,
    ACCENT: accent,
    ACCENT_DK: mixHex(accent, '000000', 0.22),
    ACCENT_SOFT: mixHex(accent, base.BG, mode === 'dark' ? 0.62 : 0.86),
    ON_ACCENT: onAccentFor(accent),
    HEADER: header,
    ON_HEADER: onAccentFor(header),
  };
}
