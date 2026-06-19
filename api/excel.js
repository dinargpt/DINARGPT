// ════════════════════════════════════════════════════════════════
// api/excel.js — Génération Excel HAUTE QUALITÉ (Voie A, ExcelJS)
//
// Flux : prompt (+ contenu de la réponse) → le modèle renvoie une SPEC
// JSON riche (feuilles / colonnes typées / lignes / totaux) → ExcelJS
// applique toute la mise en forme pro (§4 du brief) → renvoie le .xlsx
// en base64 ({ file_name, file_base64, mime_type }).
//
// Réservé Pro/Expert. Quota = compteur premium/jour (comme les messages).
// Modification d'un .xlsx uploadé = Voie B (code_execution) plus tard.
// ════════════════════════════════════════════════════════════════

import ExcelJS from 'exceljs';
import { getBearer, getUser } from '../lib/auth.mjs';
import { normalizePlan, limitsForPlan, MODELS } from '../lib/models.mjs';
import { chatComplete } from '../lib/aimlapi.mjs';
import { checkPremium, incrPremium } from '../lib/quota.mjs';
import { resolveTheme, THEME_PROMPT, mixHex } from '../lib/fileThemes.mjs';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2mb' } } };

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

const STYLE_SYSTEM_PROMPT =
`Tu es le moteur de génération de fichiers Excel de DinarGPT.
RÈGLE D'OR : comprends d'abord l'INTENTION MÉTIER (suivi de trésorerie, facture, planning,
liste clients, devis, rapport…) et structure le classeur en conséquence. N'applique pas un
template rigide : adapte colonnes, feuilles et totaux au besoin réel.

Tu réponds UNIQUEMENT avec un objet JSON valide (aucun texte, aucun markdown autour) décrivant
le classeur, selon ce schéma :
{
  "file_name": "<nom_descriptif_en_francais>.xlsx",
  "title": "<titre du document>",
  "subtitle": "<sous-titre / période / contexte court (optionnel)>",
  "theme": { "preset": "<nom>" },
  "sheets": [
    {
      "name": "<nom d'onglet explicite>",
      "title": "<titre de la feuille (optionnel)>",
      "columns": [
        { "header": "<intitulé>", "type": "text|number|currency_dz|date|percent", "total": false }
      ],
      "rows": [ ["valeur", 123, "2026-01-15"] ],
      "total_label": "TOTAL"
    }
  ]
}
${THEME_PROMPT}
RÈGLES :
- Les valeurs de "rows" suivent l'ordre des "columns".
- Montants → type "currency_dz". Pourcentages (0..1 ou 0..100) → "percent". Dates → "date"
  au format "AAAA-MM-JJ" ou "JJ/MM/AAAA". Le reste → "text" ou "number".
- Mets "total": true sur les colonnes numériques à sommer (la ligne TOTAL est calculée).
- Onglet nommé explicitement (jamais "Sheet1"). Plusieurs feuilles si pertinent.
- AUCUN texte hors du JSON.`;

// ── Helpers I/O ───────────────────────────────────────────────────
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
function extractJson(text) {
  const clean = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Réponse JSON introuvable');
  return JSON.parse(clean.slice(start, end + 1));
}

// ── Fallback (étape 8, miroir docgen) : si la structuration IA échoue,
// on construit une spec minimale directement depuis le texte disponible
// (tableau markdown détecté si présent, sinon une colonne "Contenu") —
// pour TOUJOURS renvoyer un .xlsx téléchargeable plutôt qu'une erreur 502.
export function buildFallbackSpec({ prompt, content }) {
  const source = String(content || prompt || '').trim();
  const title = String(prompt || '').trim().slice(0, 80) || 'Document DinarGPT';
  const lines = source.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  // Tableau markdown détecté : | a | b | \n |---|---| \n | 1 | 2 |
  const tableLines = lines.filter(l => /^\|.*\|$/.test(l) && !/^\|[\s:|-]+\|$/.test(l));
  if (tableLines.length >= 2) {
    const cells = tableLines.map(l => l.slice(1, -1).split('|').map(c => c.trim()));
    const headers = cells[0];
    const rows = cells.slice(1);
    return {
      file_name: title,
      title,
      sheets: [{
        name: 'Feuille1',
        title,
        columns: headers.map(h => ({ header: h || 'Col', type: 'text' })),
        rows,
      }],
    };
  }

  // Sinon : une colonne "Contenu" avec chaque ligne non vide.
  return {
    file_name: title,
    title,
    sheets: [{
      name: 'Feuille1',
      title,
      columns: [{ header: 'Contenu', type: 'text' }],
      rows: (lines.length ? lines : ['(aucun contenu)']).map(l => [l]),
    }],
  };
}

// ── Normalisation de la spec (accepte le raccourci mono-feuille) ───
export function normSpec(spec) {
  if (Array.isArray(spec.sheets) && spec.sheets.length) return spec;
  return {
    file_name: spec.file_name,
    title: spec.title,
    sheets: [{
      name: spec.sheet_name || spec.name || 'Feuille1',
      title: spec.title,
      columns: spec.columns || [],
      rows: spec.rows || [],
      total_label: spec.total_label,
    }],
  };
}

// ── Rendu ExcelJS (toutes les règles de style §4) ─────────────────
const FMT = { currency_dz: '#,##0 "DA"', number: '#,##0', percent: '0.0%', date: 'DD/MM/YYYY' };

// Palette ARGB (FF + hex) dérivée du THÈME (preset/accent/mode). Gère le
// mode sombre : fond des cellules + encre claire (le tableur reste lisible).
function xlsxPalette(theme) {
  const P = resolveTheme(theme);
  const dark = P.mode === 'dark';
  const argb = h => 'FF' + h;
  return {
    dark,
    HEADER_FILL: argb(P.ACCENT),                                   // en-têtes : accent plein
    HEADER_TEXT: argb(P.ON_ACCENT),                                // texte d'en-tête lisible
    TITLE_FILL:  argb(mixHex(P.ACCENT, P.BG, dark ? 0.72 : 0.88)), // titre/total : teinte d'accent
    BAND_FILL:   argb(mixHex(P.ACCENT, P.BG, dark ? 0.82 : 0.95)), // bandes alternées
    DATA_FILL:   P.BG === 'FFFFFF' ? null : argb(P.BG),            // fond des données si non blanc
    INK:         argb(P.INK),                                      // texte principal
    LINE:        argb(P.LINE),                                     // bordures
    ACCENT:      argb(P.ACCENT),
  };
}

function parseDate(v) {
  if (v instanceof Date) return v;
  const s = String(v).trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  return null;
}

export function buildWorkbook(spec) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DinarGPT';
  const PAL = xlsxPalette(spec.theme);
  const THIN = { style: 'thin', color: { argb: PAL.LINE } };
  const BORDER = { top: THIN, bottom: THIN, left: THIN, right: THIN };
  const solid = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

  for (const sh of spec.sheets) {
    const cols = Array.isArray(sh.columns) ? sh.columns : [];
    const rows = Array.isArray(sh.rows) ? sh.rows : [];
    const ncol = Math.max(cols.length, 1);
    const ws = wb.addWorksheet(String(sh.name || 'Feuille1').slice(0, 31), { properties: { tabColor: { argb: PAL.ACCENT } } });
    let r = 1;

    // Ligne TITRE (fusionnée)
    const docTitle = sh.title || spec.title;
    if (docTitle) {
      ws.mergeCells(r, 1, r, ncol);
      const tc = ws.getCell(r, 1);
      tc.value = String(docTitle);
      tc.font = { name: 'Calibri', bold: true, size: 14, color: { argb: PAL.INK } };
      tc.alignment = { horizontal: 'center', vertical: 'middle' };
      tc.fill = solid(PAL.TITLE_FILL);
      ws.getRow(r).height = 28;
      r++;
    }

    // Ligne SOUS-TITRE (fusionnée, encre douce) — métadonnée / contexte
    const docSub = sh.subtitle || spec.subtitle;
    if (docSub) {
      ws.mergeCells(r, 1, r, ncol);
      const sc = ws.getCell(r, 1);
      sc.value = String(docSub);
      sc.font = { name: 'Calibri', italic: true, size: 11, color: { argb: 'FF' + resolveTheme(spec.theme).INK_SOFT } };
      sc.alignment = { horizontal: 'center', vertical: 'middle' };
      sc.fill = solid(PAL.TITLE_FILL);
      ws.getRow(r).height = 18;
      r++;
    }

    // Ligne EN-TÊTES
    const headerRowIdx = r;
    const hr = ws.getRow(headerRowIdx);
    cols.forEach((c, i) => {
      const cell = hr.getCell(i + 1);
      cell.value = c.header || ('Col' + (i + 1));
      cell.font = { name: 'Calibri', bold: true, color: { argb: PAL.HEADER_TEXT }, size: 11 };
      cell.fill = solid(PAL.HEADER_FILL);
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = BORDER;
    });
    hr.height = 26;
    r++;

    // Lignes de DONNÉES
    const dataStart = r;
    rows.forEach((row, ri) => {
      const xr = ws.getRow(r);
      xr.height = 20; // un peu d'air entre les lignes (look moderne)
      cols.forEach((c, i) => {
        const cell = xr.getCell(i + 1);
        let v = Array.isArray(row) ? row[i] : row[c.header];
        const type = c.type || 'text';
        if (type === 'date' && v != null && v !== '') {
          const d = parseDate(v);
          if (d) { cell.value = d; cell.numFmt = FMT.date; } else cell.value = String(v);
        } else if (type === 'currency_dz' || type === 'number' || type === 'percent') {
          const num = typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[^\d.,-]/g, '').replace(',', '.'));
          cell.value = isFinite(num) && String(v).trim() !== '' ? num : (v == null ? '' : v);
          cell.numFmt = FMT[type];
        } else {
          cell.value = v == null ? '' : v;
        }
        cell.font = { name: 'Calibri', size: 11, color: { argb: PAL.INK } };
        cell.border = BORDER;
        cell.alignment = { vertical: 'middle', horizontal: type !== 'text' ? 'right' : 'left' };
        // Bandes alternées ; sinon, fond du thème (sombre/teinté) si défini.
        if (rows.length > 5 && ri % 2 === 1) cell.fill = solid(PAL.BAND_FILL);
        else if (PAL.DATA_FILL) cell.fill = solid(PAL.DATA_FILL);
      });
      r++;
    });

    // Ligne TOTAL (sommes auto des colonnes total:true)
    if (rows.length && cols.some(c => c.total)) {
      const tr = ws.getRow(r);
      cols.forEach((c, i) => {
        const cell = tr.getCell(i + 1);
        if (i === 0) cell.value = sh.total_label || 'TOTAL';
        else if (c.total) {
          const L = ws.getColumn(i + 1).letter;
          cell.value = { formula: `SUM(${L}${dataStart}:${L}${r - 1})` };
          cell.numFmt = FMT[c.type] || FMT.number;
        }
        cell.font = { name: 'Calibri', bold: true, size: 11, color: { argb: PAL.INK } };
        cell.fill = solid(PAL.TITLE_FILL);
        cell.border = { top: { style: 'medium', color: { argb: PAL.ACCENT } }, bottom: THIN, left: THIN, right: THIN };
        cell.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'right' };
      });
      r++;
    }

    // Largeurs AUTO
    cols.forEach((c, i) => {
      let max = String(c.header || '').length + 2;
      rows.forEach(row => {
        const v = Array.isArray(row) ? row[i] : row[c.header];
        if (v != null) max = Math.max(max, String(v).length + 2);
      });
      ws.getColumn(i + 1).width = Math.min(Math.max(max, 10), 50);
    });

    // Figer la ligne d'en-têtes + masquer le quadrillage (look « moderne »,
    // façon rapport conçu plutôt que feuille brute).
    ws.views = [{ state: 'frozen', ySplit: headerRowIdx, showGridLines: false }];
    // Filtres sur les en-têtes (pratique + moderne) si plusieurs colonnes.
    if (cols.length > 1 && rows.length) {
      ws.autoFilter = { from: { row: headerRowIdx, column: 1 }, to: { row: headerRowIdx, column: ncol } };
    }
  }

  return wb;
}

// ── Handler ───────────────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée' });

  const user = await getUser(getBearer(req));
  if (!user) return sendJson(res, 401, { error: 'Non authentifié' });

  const plan = normalizePlan(user.plan);
  if (plan === 'standard') {
    return sendJson(res, 403, { error: 'La génération de fichiers est réservée aux paliers Pro et Expert.', upgrade: true });
  }

  // Quota premium/jour (même mécanisme que les messages)
  const limit = limitsForPlan(plan).premiumPerDay;
  const q = await checkPremium(user.id, limit);
  if (q.enforced && !q.allowed) {
    return sendJson(res, 429, { error: 'Quota de génération atteint pour aujourd\'hui — passe à un palier supérieur.', upgrade: true });
  }

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }
  const prompt = String(body.prompt || '').trim();
  const content = String(body.content || '').trim();
  if (body.fileBase64) {
    return sendJson(res, 400, { error: 'La modification d\'un fichier Excel existant arrivera bientôt (Voie B).' });
  }
  if (!prompt && !content) return sendJson(res, 400, { error: 'Demande vide.' });

  console.log('[excel] requête', { promptChars: prompt.length, contentChars: content.length });

  // 1) Le modèle structure la spec JSON
  let spec;
  let specSource = 'ai';
  try {
    const out = await chatComplete({
      model: MODELS.premium_claude,
      max_tokens: 8000,
      // NB : ne pas envoyer `temperature` — claude-opus-4-8 la refuse
      // (AI/ML API renvoie 400 "temperature is deprecated for this model"),
      // ce qui faisait échouer TOUTE génération de fichier.
      messages: [
        { role: 'system', content: STYLE_SYSTEM_PROMPT },
        { role: 'user', content: `DEMANDE: ${prompt || '(générer un tableau pertinent)'}\n\nCONTENU À STRUCTURER (issu de la réponse, peut contenir un tableau) :\n${content}`.slice(0, 16000) },
      ],
    });
    spec = normSpec(extractJson(out));
  } catch (e) {
    // Étape 8 (miroir docgen) : structuration IA échouée → on construit
    // quand même un .xlsx à partir du texte disponible plutôt que de
    // renvoyer une erreur (le bouton ne doit jamais "ne rien faire").
    console.log('[excel] structuration IA échouée, fallback texte brut:', String(e.message || e).slice(0, 200));
    spec = normSpec(buildFallbackSpec({ prompt, content }));
    specSource = 'fallback';
  }
  console.log('[excel] spec prête', { source: specSource, sheets: (spec.sheets || []).length });

  // 2) Rendu ExcelJS + renvoi base64 (octets identiques côté client)
  try {
    const wb = buildWorkbook(spec);
    const buf = Buffer.from(await wb.xlsx.writeBuffer());
    await incrPremium(user.id); // décrémente le quota après succès

    let file_name = spec.file_name || 'dinargpt.xlsx';
    if (!/\.xlsx$/i.test(file_name)) file_name += '.xlsx';

    return sendJson(res, 200, { file_name, file_base64: buf.toString('base64'), mime_type: XLSX_MIME });
  } catch (e) {
    return sendJson(res, 500, { error: 'Échec de génération du fichier.', detail: String(e.message || e).slice(0, 300) });
  }
}
