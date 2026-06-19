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
`Tu es le moteur de génération de classeurs Excel de DinarGPT, façon RAPPORT PRO (style Claude/Anthropic).
RÈGLE D'OR : comprends d'abord l'INTENTION MÉTIER (trésorerie, facture, planning, ventes, devis,
rapport…) puis STRUCTURE un rapport AÉRÉ et HIÉRARCHISÉ — surtout pas un simple tableau brut.

Réponds UNIQUEMENT avec un objet JSON valide (aucun texte, aucun markdown autour) :
{
  "file_name": "<nom_descriptif_fr>.xlsx",
  "title": "<titre du rapport>",
  "subtitle": "<période / contexte court (optionnel)>",
  "theme": { "preset": "report" },
  "sheets": [
    {
      "name": "<onglet explicite (jamais Sheet1)>",
      "blocks": [
        { "type": "kpi", "items": [ { "label": "Revenus", "value": "4 200 000 DA" }, { "label": "Croissance", "value": "+18 %" } ] },
        { "type": "section", "text": "Détail mensuel" },
        { "type": "table",
          "columns": [ { "header": "Mois", "type": "text" }, { "header": "Montant", "type": "currency_dz", "total": true }, { "header": "Part", "type": "percent" } ],
          "rows": [ ["Janvier", 1500000, 0.36], ["Février", 2700000, 0.64] ],
          "total_label": "TOTAL" },
        { "type": "callout", "text": "Recommandation : prioriser le B2B (+50 % de marge)." },
        { "type": "divider" }
      ]
    }
  ]
}
${THEME_PROMPT}
STRUCTURE (impératif, façon rapport pro) :
- CHIFFRES CLÉS en tête dans un bloc "kpi" (2 à 4 cartes label/valeur) quand c'est pertinent.
- Un "section" avant chaque grand "table" ; un "callout" pour l'insight / la recommandation.
- "divider" pour séparer les grandes parties. Plusieurs feuilles si pertinent.
TYPES de colonnes : montants → "currency_dz" (ou "currency" pour 2 décimales), pourcentages
(0..1) → "percent", dates "AAAA-MM-JJ" → "date", entiers → "number", sinon "text".
- "rows" suit l'ordre des "columns". "total":true sur les colonnes numériques à sommer.
- Thème par défaut "report" (bleu nuit + cyan). Couleur/style demandé (« dark minimaliste »,
  « vert », « corporate »…) → choisis le preset adapté.
AUCUN texte hors du JSON.`;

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
      file_name: title, title,
      sheets: [{ name: 'Feuille1', blocks: [{ type: 'table', columns: headers.map(h => ({ header: h || 'Col', type: 'text' })), rows }] }],
    };
  }

  // Sinon : une colonne "Contenu" avec chaque ligne non vide.
  return {
    file_name: title, title,
    sheets: [{ name: 'Feuille1', blocks: [{ type: 'table', columns: [{ header: 'Contenu', type: 'text' }], rows: (lines.length ? lines : ['(aucun contenu)']).map(l => [l]) }] }],
  };
}

// ── Normalisation de la spec → modèle « blocs » ────────────────────
// Accepte : sheets[].blocks (nouveau), sheets[].columns/rows (legacy), ou le
// raccourci mono-feuille columns/rows au niveau racine. Convertit tout en
// sheets[].blocks pour un rendu uniforme.
export function normSpec(spec) {
  let sheets = (Array.isArray(spec.sheets) && spec.sheets.length) ? spec.sheets : [{
    name: spec.sheet_name || spec.name || 'Feuille1',
    title: spec.title, subtitle: spec.subtitle,
    columns: spec.columns || [], rows: spec.rows || [], total_label: spec.total_label, blocks: spec.blocks,
  }];
  sheets = sheets.map(sh => {
    let blocks = (Array.isArray(sh.blocks) && sh.blocks.length) ? sh.blocks.slice() : null;
    if (!blocks) {
      blocks = [];
      const cols = Array.isArray(sh.columns) ? sh.columns : [];
      const rows = Array.isArray(sh.rows) ? sh.rows : [];
      if (cols.length || rows.length) blocks.push({ type: 'table', title: sh.table_title, columns: cols, rows, total_label: sh.total_label });
    }
    return { name: sh.name || 'Feuille1', title: sh.title, subtitle: sh.subtitle, blocks };
  });
  return { file_name: spec.file_name, title: spec.title, subtitle: spec.subtitle, theme: spec.theme, sheets };
}

// ── Rendu ExcelJS — rapport pro (titre + KPI + sections + tables + callout) ──
const FMT = {
  currency_dz: '#,##0 "DA"', currency: '#,##0.00', money: '#,##0.00',
  number: '#,##0', int: '#,##0', percent: '0.0%', date: 'DD/MM/YYYY',
};

// Palette ARGB (FF + hex) dérivée du THÈME. HEADER = bandeau titre fort (foncé) ;
// ACCENT = en-têtes de table / totaux / KPI ; BAND = lignes alternées ; CALLOUT =
// fond d'encadré ; PANEL = cartes KPI. Mode sombre géré (fond + encre claire).
function xlsxPalette(theme) {
  const P = resolveTheme(theme);
  const dark = P.mode === 'dark';
  const argb = h => 'FF' + h;
  return {
    dark,
    P,
    BG:        argb(P.BG),
    BG_WHITE:  P.BG === 'FFFFFF',
    PANEL:     argb(P.PANEL),                                       // cartes KPI
    HEADER:    argb(P.HEADER),                                      // bandeau titre (foncé)
    ON_HEADER: argb(P.ON_HEADER),                                   // texte du bandeau
    ACCENT:    argb(P.ACCENT),                                      // en-têtes de table
    ON_ACCENT: argb(P.ON_ACCENT),
    BAND:      argb(mixHex(P.ACCENT, P.BG, dark ? 0.82 : 0.955)),   // lignes alternées
    CALLOUT:   argb(mixHex(P.ACCENT, P.BG, dark ? 0.74 : 0.90)),    // encadré
    INK:       argb(P.INK),
    INK_SOFT:  argb(P.INK_SOFT),
    LINE:      argb(P.LINE),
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

const FONT = 'Calibri';
const NUMERIC = new Set(['currency_dz', 'currency', 'money', 'number', 'int', 'percent']);

// Colonne A = marge de respiration ; le contenu commence en colonne 2.
const C0 = 2;

function coerceNumber(v) {
  if (typeof v === 'number') return v;
  const s = String(v == null ? '' : v).trim();
  if (!s) return null;
  const n = Number(s.replace(/[^\d.,-]/g, '').replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : null;
}

export function buildWorkbook(spec) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DinarGPT';
  const PAL = xlsxPalette(spec.theme);
  const THIN = { style: 'thin', color: { argb: PAL.LINE } };
  const solid = argb => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });

  for (const sh of spec.sheets) {
    const blocks = Array.isArray(sh.blocks) ? sh.blocks : [];
    const ws = wb.addWorksheet(String(sh.name || 'Feuille1').slice(0, 31), {
      properties: { tabColor: { argb: PAL.ACCENT }, defaultRowHeight: 18 },
      views: [{ showGridLines: false }],
    });

    // Largeur de grille = colonnes de contenu (max sur tous les blocs).
    let gridW = 4;
    for (const b of blocks) {
      if (b.type === 'table') gridW = Math.max(gridW, (b.columns || []).length || 1);
      else if (b.type === 'kpi') gridW = Math.max(gridW, Math.min((b.items || []).length, 4) * 2);
    }
    gridW = Math.min(gridW, 16);
    const lastCol = C0 + gridW - 1;
    const colMax = {};                          // largeur max par index de colonne absolu
    const noteW = (col, len) => { colMax[col] = Math.max(colMax[col] || 0, len); };

    let r = 1;
    let freezeRow = 0;                           // 1ère ligne d'en-tête de table → fige au-dessous

    // ── Bandeau TITRE + SOUS-TITRE (fond HEADER foncé, texte clair) ──
    const docTitle = sh.title || spec.title;
    const docSub = sh.subtitle || spec.subtitle;
    if (docTitle) {
      ws.mergeCells(r, C0, r, lastCol);
      const tc = ws.getCell(r, C0);
      tc.value = String(docTitle);
      tc.font = { name: FONT, bold: true, size: 16, color: { argb: PAL.ON_HEADER } };
      tc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
      for (let c = C0; c <= lastCol; c++) ws.getCell(r, c).fill = solid(PAL.HEADER);
      ws.getRow(r).height = docSub ? 26 : 30;
      r++;
      if (docSub) {
        ws.mergeCells(r, C0, r, lastCol);
        const sc = ws.getCell(r, C0);
        sc.value = String(docSub);
        sc.font = { name: FONT, italic: true, size: 11, color: { argb: PAL.ON_HEADER } };
        sc.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
        for (let c = C0; c <= lastCol; c++) ws.getCell(r, c).fill = solid(PAL.HEADER);
        ws.getRow(r).height = 18;
        r++;
      }
      ws.getRow(r).height = 7; r++;              // respiration sous le bandeau
    }

    // ── Rendu des blocs (avec ligne vide d'espacement entre chacun) ──
    for (let bi = 0; bi < blocks.length; bi++) {
      const b = blocks[bi] || {};
      const type = String(b.type || '').toLowerCase();

      if (type === 'kpi') {
        const items = (b.items || []).slice(0, 4);
        if (!items.length) continue;
        const rowV = r, rowL = r + 1;
        items.forEach((it, i) => {
          const c1 = C0 + i * 2, c2 = c1 + 1;
          ws.mergeCells(rowV, c1, rowV, c2);
          ws.mergeCells(rowL, c1, rowL, c2);
          const vCell = ws.getCell(rowV, c1);
          vCell.value = it && it.value != null ? String(it.value) : '';
          vCell.font = { name: FONT, bold: true, size: 18, color: { argb: PAL.ACCENT } };
          vCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          const lCell = ws.getCell(rowL, c1);
          lCell.value = it && it.label != null ? String(it.label).toUpperCase() : '';
          lCell.font = { name: FONT, size: 9, color: { argb: PAL.INK_SOFT } };
          lCell.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };
          noteW(c1, Math.ceil(String(vCell.value).length / 2) + 4);
          // Fond PANEL sur la carte + liseré d'accent à gauche + cadre fin.
          ws.getCell(rowV, c1).fill = solid(PAL.PANEL); ws.getCell(rowV, c2).fill = solid(PAL.PANEL);
          ws.getCell(rowL, c1).fill = solid(PAL.PANEL); ws.getCell(rowL, c2).fill = solid(PAL.PANEL);
          const accentL = { style: 'thick', color: { argb: PAL.ACCENT } };
          ws.getCell(rowV, c1).border = { left: accentL, top: THIN };
          ws.getCell(rowL, c1).border = { left: accentL, bottom: THIN };
          ws.getCell(rowV, c2).border = { top: THIN, right: THIN };
          ws.getCell(rowL, c2).border = { bottom: THIN, right: THIN };
        });
        ws.getRow(rowV).height = 28; ws.getRow(rowL).height = 16;
        r += 2;

      } else if (type === 'section') {
        const sc = ws.getCell(r, C0);
        sc.value = String(b.text || '');
        sc.font = { name: FONT, bold: true, size: 12.5, color: { argb: PAL.INK } };
        sc.alignment = { horizontal: 'left', vertical: 'middle' };
        for (let c = C0; c <= lastCol; c++) {
          ws.getCell(r, c).border = { bottom: { style: 'medium', color: { argb: PAL.ACCENT } } };
        }
        noteW(C0, String(b.text || '').length + 2);
        ws.getRow(r).height = 22; r++;

      } else if (type === 'callout') {
        ws.mergeCells(r, C0, r, lastCol);
        const cc = ws.getCell(r, C0);
        cc.value = String(b.text || '');
        cc.font = { name: FONT, italic: true, size: 11, color: { argb: PAL.INK } };
        cc.alignment = { horizontal: 'left', vertical: 'middle', wrapText: true, indent: 1 };
        for (let c = C0; c <= lastCol; c++) {
          const cel = ws.getCell(r, c);
          cel.fill = solid(PAL.CALLOUT);
          cel.border = { top: THIN, bottom: THIN };
          if (c === C0) cel.border = { ...cel.border, left: { style: 'thick', color: { argb: PAL.ACCENT } } };
          if (c === lastCol) cel.border = { ...cel.border, right: THIN };
        }
        const txtLen = String(b.text || '').length;
        ws.getRow(r).height = Math.min(64, 24 + Math.floor(txtLen / Math.max(gridW * 9, 1)) * 14);
        r++;

      } else if (type === 'divider') {
        for (let c = C0; c <= lastCol; c++) ws.getCell(r, c).border = { bottom: THIN };
        ws.getRow(r).height = 6; r++;

      } else if (type === 'table' || b.columns || b.rows) {
        const cols = Array.isArray(b.columns) ? b.columns : [];
        const rows = Array.isArray(b.rows) ? b.rows : [];
        if (b.title) {                          // titre de table = mini-section
          const sc = ws.getCell(r, C0);
          sc.value = String(b.title);
          sc.font = { name: FONT, bold: true, size: 12, color: { argb: PAL.INK } };
          noteW(C0, String(b.title).length + 2);
          ws.getRow(r).height = 20; r++;
        }
        // En-têtes (fond ACCENT, texte ON_ACCENT)
        const headerRow = r;
        if (!freezeRow) freezeRow = headerRow;
        cols.forEach((c, i) => {
          const col = C0 + i;
          const cell = ws.getCell(headerRow, col);
          cell.value = c.header || ('Col' + (i + 1));
          cell.font = { name: FONT, bold: true, size: 11, color: { argb: PAL.ON_ACCENT } };
          cell.fill = solid(PAL.ACCENT);
          cell.alignment = { horizontal: (c.type && NUMERIC.has(c.type)) ? 'right' : 'left', vertical: 'middle', wrapText: true, indent: 1 };
          cell.border = { bottom: { style: 'medium', color: { argb: PAL.ACCENT } } };
          noteW(col, String(cell.value).length + 3);
        });
        ws.getRow(headerRow).height = 24; r++;
        // Données (alternance BG / BAND, alignement par type)
        const dataStart = r;
        rows.forEach((row, ri) => {
          const xr = ws.getRow(r); xr.height = 20;
          cols.forEach((c, i) => {
            const col = C0 + i;
            const cell = xr.getCell(col);
            let v = Array.isArray(row) ? row[i] : row[c.header];
            const t = c.type || 'text';
            if (t === 'date' && v != null && v !== '') {
              const d = parseDate(v);
              if (d) { cell.value = d; cell.numFmt = FMT.date; } else cell.value = String(v);
            } else if (NUMERIC.has(t)) {
              const num = coerceNumber(v);
              if (num != null) { cell.value = num; cell.numFmt = FMT[t] || FMT.number; }
              else cell.value = v == null ? '' : v;
            } else {
              cell.value = v == null ? '' : v;
            }
            cell.font = { name: FONT, size: 11, color: { argb: PAL.INK } };
            cell.alignment = { vertical: 'middle', horizontal: NUMERIC.has(t) ? 'right' : 'left', indent: 1 };
            cell.fill = solid(ri % 2 === 1 ? PAL.BAND : PAL.BG);
            cell.border = { bottom: THIN };
            noteW(col, String(cell.value == null ? '' : cell.value).length + 3);
          });
          r++;
        });
        // Ligne TOTAL (somme auto des colonnes total:true)
        if (rows.length && cols.some(c => c.total)) {
          const tr = ws.getRow(r);
          cols.forEach((c, i) => {
            const col = C0 + i;
            const cell = tr.getCell(col);
            if (i === 0) cell.value = b.total_label || 'TOTAL';
            else if (c.total) {
              const L = ws.getColumn(col).letter;
              cell.value = { formula: `SUM(${L}${dataStart}:${L}${r - 1})` };
              cell.numFmt = FMT[c.type] || FMT.number;
            }
            cell.font = { name: FONT, bold: true, size: 11, color: { argb: PAL.ON_ACCENT } };
            cell.fill = solid(PAL.ACCENT);
            cell.alignment = { vertical: 'middle', horizontal: i === 0 ? 'left' : 'right', indent: 1 };
            cell.border = { top: { style: 'medium', color: { argb: PAL.ACCENT } } };
          });
          tr.height = 22; r++;
        }
        // Filtre sur les en-têtes si plusieurs colonnes.
        if (cols.length > 1 && rows.length) {
          ws.autoFilter = { from: { row: headerRow, column: C0 }, to: { row: headerRow, column: C0 + cols.length - 1 } };
        }
      }

      ws.getRow(r).height = 7; r++;              // ligne d'espacement entre blocs
    }

    const lastRow = r;

    // Largeurs : colonne A = marge fine ; colonnes de contenu d'après le contenu.
    ws.getColumn(1).width = 2.4;
    for (let c = C0; c <= lastCol; c++) {
      const w = colMax[c] || 14;
      ws.getColumn(c).width = Math.min(Math.max(w, 11), 46);
    }

    // Mode sombre / teinté : remplir tout le rectangle utilisé avec le fond du
    // thème (les cellules sans fill explicite resteraient blanches sinon).
    if (!PAL.BG_WHITE) {
      for (let rr = 1; rr <= lastRow; rr++) {
        for (let cc = 1; cc <= lastCol; cc++) {
          const cell = ws.getCell(rr, cc);
          if (!cell.fill) cell.fill = solid(PAL.BG);
        }
      }
    }

    // Figer le bandeau + la 1ère en-tête de table.
    if (freezeRow) ws.views = [{ state: 'frozen', ySplit: freezeRow, xSplit: 0, showGridLines: false }];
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
