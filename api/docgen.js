// ════════════════════════════════════════════════════════════════
// api/docgen.js — Génération Word / PowerPoint / PDF HAUTE QUALITÉ
//
// Même pattern que api/excel.js : le modèle renvoie une SPEC JSON
// structurée → un renderer (docx / pptxgenjs / pdf-lib) applique une
// mise en forme professionnelle → renvoie le fichier en base64
// ({ file_name, file_base64, mime_type }).
//
// Réservé Pro/Expert. Quota = compteur premium/jour (comme les messages).
// ════════════════════════════════════════════════════════════════

import {
  Document, Packer, Paragraph, TextRun,
  Table, TableRow, TableCell, WidthType, ShadingType, BorderStyle,
} from 'docx';
import PptxGenJS from 'pptxgenjs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

import { getBearer, getUser } from '../lib/auth.mjs';
import { normalizePlan, limitsForPlan, MODELS } from '../lib/models.mjs';
import { chatComplete } from '../lib/aimlapi.mjs';
import { checkPremium, incrPremium } from '../lib/quota.mjs';
import { resolveTheme, THEME_PROMPT, mixHex } from '../lib/fileThemes.mjs';

export const config = { maxDuration: 60, api: { bodyParser: { sizeLimit: '2mb' } } };

const ACCENT = '0B6E4F'; // vert foncé professionnel (sans #)

const FORMATS = {
  word: { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
  ppt:  { ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
  pdf:  { ext: 'pdf',  mime: 'application/pdf' },
};

// ── Prompts de structuration (par format) ─────────────────────────
const DOC_BLOCKS_SCHEMA =
`Réponds UNIQUEMENT avec un JSON valide (aucun texte autour) :
{
  "file_name": "<nom_descriptif_fr>",
  "title": "<titre du document>",
  "subtitle": "<sous-titre court (optionnel)>",
  "theme": { "preset":"<nom>" },
  "blocks": [
    { "type": "heading", "level": 1, "text": "..." },
    { "type": "paragraph", "text": "Texte. Tu peux mettre du **gras**." },
    { "type": "kpi", "items": [ { "label":"CA 2025", "value":"4,2 M DA" } ] },
    { "type": "callout", "text": "Message clé à mettre en avant." },
    { "type": "bullets", "items": ["...", "..."] },
    { "type": "table", "headers": ["Col1","Col2"], "rows": [["a","b"]] },
    { "type": "divider" }
  ]
}
${THEME_PROMPT}
DESIGN (impératif, façon rapport pro) :
- Aère le document : un titre fort, un "subtitle" court, des sections claires en "heading".
- Mets les CHIFFRES CLÉS en tête dans un bloc "kpi" (2 à 4 cartes label/valeur).
- Mets les messages importants / conclusions dans un "callout" (encadré accentué).
- Compare les données en "table" (en-têtes nets). Sépare les grandes parties par "divider".
- Évite les longs paragraphes : phrases courtes, listes "bullets" quand c'est une énumération.`;

const SYS = {
  word:
`Tu es le moteur de documents Word de DinarGPT. Comprends l'INTENTION (lettre, contrat, rapport,
CV, devis, note…) et structure un document PROFESSIONNEL, élégant et complet.
${DOC_BLOCKS_SCHEMA}
Rédige en français. AUCUN texte hors du JSON.`,
  pdf:
`Tu es le moteur de documents PDF de DinarGPT. Comprends l'INTENTION et produis un document
PROFESSIONNEL à la mise en page soignée (façon rapport conçu, pas une simple page de texte).
${DOC_BLOCKS_SCHEMA}
Rédige en français. AUCUN texte hors du JSON.`,
  ppt:
`Tu es le moteur de présentations PowerPoint de DinarGPT. Tu produis des slides au design MODERNE et
professionnel (thème clair, accents colorés, titres percutants, rythme visuel). Comprends l'INTENTION
et structure une présentation claire et convaincante.
Réponds UNIQUEMENT avec un JSON valide :
{ "file_name":"<nom_fr>", "title":"<titre accrocheur>", "subtitle":"<sous-titre court>",
  "theme": { "preset":"<nom>" },
  "slides":[ { "title":"...", "subtitle":"(optionnel)", "layout":"bullets|section", "bullets":["...","..."] } ] }
${THEME_PROMPT}
Règles de QUALITÉ (impératif) :
- 6 à 10 slides. Titres COURTS et forts (max ~6 mots).
- 3 à 5 puces par slide, chacune CONCISE et percutante (max ~12 mots) — JAMAIS de paragraphes.
- Insère 1 à 2 slides "layout":"section" en intertitres pour rythmer (sans puces).
- Commence par l'essentiel, finis par une slide de conclusion/appel à l'action.
Français. AUCUN texte hors du JSON.`,
};

// ── Helpers ───────────────────────────────────────────────────────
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

// ── Fallback (étape 8) : si la structuration IA échoue (timeout, JSON
// invalide, refus…), on construit une spec minimale directement depuis
// le texte déjà disponible (réponse assistant / contenu extrait / demande
// utilisateur) — pour TOUJOURS renvoyer un fichier téléchargeable plutôt
// qu'une erreur 502 (le bouton ne doit jamais "ne rien faire").
export function buildFallbackSpec(format, { prompt, content }) {
  const source = String(content || prompt || '').trim() || 'Document généré par DinarGPT.';
  const title = String(prompt || '').trim().slice(0, 80) || 'Document DinarGPT';
  const blocks = [];
  let bulletBuf = null;
  const flush = () => { if (bulletBuf) { blocks.push({ type: 'bullets', items: bulletBuf }); bulletBuf = null; } };
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) { flush(); continue; }
    let m;
    if (/^\|[\s:|-]+\|$/.test(line)) continue; // séparateur de tableau markdown
    if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) {
      flush();
      blocks.push({ type: 'heading', level: m[1].length, text: m[2] });
    } else if ((m = /^[-*•]\s+(.*)$/.exec(line))) {
      (bulletBuf || (bulletBuf = [])).push(m[1]);
    } else if (/^\|.*\|$/.test(line)) {
      flush();
      blocks.push({ type: 'paragraph', text: line.replace(/^\||\|$/g, '').replace(/\|/g, '  —  ') });
    } else {
      flush();
      blocks.push({ type: 'paragraph', text: line });
    }
  }
  flush();
  if (!blocks.length) blocks.push({ type: 'paragraph', text: source });

  if (format === 'ppt') {
    const slides = [];
    let cur = null;
    for (const b of blocks) {
      if (b.type === 'heading') { cur = { title: b.text, bullets: [] }; slides.push(cur); }
      else {
        if (!cur) { cur = { title, bullets: [] }; slides.push(cur); }
        if (b.type === 'bullets') cur.bullets.push(...b.items);
        else cur.bullets.push(b.text);
      }
    }
    return { file_name: title, title, subtitle: 'Généré par DinarGPT', slides: slides.slice(0, 12) };
  }

  return { file_name: title, title, blocks };
}
// **gras** → runs docx (couleur d'encre optionnelle pour les thèmes sombres)
function mdRuns(line, baseSize = 22, color) {
  return String(line).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p =>
    p.startsWith('**') && p.endsWith('**')
      ? new TextRun({ text: p.slice(2, -2), bold: true, size: baseSize, color })
      : new TextRun({ text: p, size: baseSize, color })
  );
}

// ── WORD (docx) — thème complet (fond, encre, accent) ─────────────
function docxTable(b, P) {
  const headers = b.headers || [];
  const rows = b.rows || [];
  const bandFill = mixHex(P.ACCENT, P.BG, P.mode === 'dark' ? 0.84 : 0.93); // bande légère
  const headRow = new TableRow({
    tableHeader: true,
    children: headers.map(h => new TableCell({
      shading: { fill: P.ACCENT, type: ShadingType.CLEAR, color: 'auto' },
      children: [new Paragraph({ children: [new TextRun({ text: String(h), bold: true, color: P.ON_ACCENT, size: 20 })] })],
    })),
  });
  const bodyRows = rows.map((r, ri) => new TableRow({
    children: (Array.isArray(r) ? r : [r]).map(c => new TableCell({
      shading: ri % 2 === 1 ? { fill: bandFill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
      children: [new Paragraph({ children: [new TextRun({ text: c == null ? '' : String(c), size: 20, color: P.INK })] })],
    })),
  }));
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [headRow, ...bodyRows] });
}
// Cartes KPI Word : un tableau 1×N (valeur en gros + accent, libellé doux)
function docxKpi(items, P) {
  const cells = (items || []).slice(0, 4).map(it => new TableCell({
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    shading: { fill: P.PANEL, type: ShadingType.CLEAR, color: 'auto' },
    children: [
      new Paragraph({ children: [new TextRun({ text: String(it && it.value != null ? it.value : ''), bold: true, size: 34, color: P.ACCENT })] }),
      new Paragraph({ children: [new TextRun({ text: String(it && it.label != null ? it.label : ''), size: 18, color: P.INK_SOFT })] }),
    ],
  }));
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [new TableRow({ children: cells })] });
}

export async function buildWord(spec) {
  const P = resolveTheme(spec.theme);
  const children = [];
  if (spec.title) {
    children.push(new Paragraph({
      children: [new TextRun({ text: String(spec.title), bold: true, size: 36, color: P.ACCENT })],
      spacing: { after: spec.subtitle ? 60 : 240 },
      border: spec.subtitle ? undefined : { bottom: { color: P.ACCENT, size: 8, style: BorderStyle.SINGLE, space: 2 } },
    }));
  }
  if (spec.subtitle) {
    children.push(new Paragraph({
      children: [new TextRun({ text: String(spec.subtitle), size: 24, color: P.INK_SOFT })],
      spacing: { after: 240 },
      border: { bottom: { color: P.ACCENT, size: 8, style: BorderStyle.SINGLE, space: 2 } },
    }));
  }
  for (const b of spec.blocks || []) {
    if (b.type === 'heading') {
      const size = { 1: 30, 2: 26, 3: 22 }[b.level] || 26;
      children.push(new Paragraph({
        children: [new TextRun({ text: String(b.text || ''), bold: true, size, color: (b.level <= 2 ? P.ACCENT : P.INK) })],
        spacing: { before: 240, after: 100 },
      }));
    } else if (b.type === 'bullets') {
      for (const it of b.items || []) {
        children.push(new Paragraph({ children: [new TextRun({ text: String(it), size: 22, color: P.INK })], bullet: { level: 0 }, spacing: { after: 60 } }));
      }
    } else if (b.type === 'kpi') {
      children.push(docxKpi(b.items, P));
      children.push(new Paragraph({ spacing: { after: 160 } }));
    } else if (b.type === 'callout') {
      children.push(new Paragraph({
        shading: { fill: mixHex(P.ACCENT, P.BG, P.mode === 'dark' ? 0.82 : 0.92), type: ShadingType.CLEAR, color: 'auto' },
        border: { left: { color: P.ACCENT, size: 18, style: BorderStyle.SINGLE, space: 8 } },
        indent: { left: 160 },
        children: mdRuns(b.text || '', 22, P.INK),
        spacing: { before: 100, after: 180 },
      }));
    } else if (b.type === 'divider') {
      children.push(new Paragraph({ border: { bottom: { color: P.LINE, size: 6, style: BorderStyle.SINGLE, space: 1 } }, spacing: { before: 80, after: 160 } }));
    } else if (b.type === 'table') {
      children.push(docxTable(b, P));
      children.push(new Paragraph({ spacing: { after: 120 } }));
    } else {
      children.push(new Paragraph({ children: mdRuns(b.text || '', 22, P.INK), spacing: { after: 120 } }));
    }
  }
  const doc = new Document({
    background: { color: P.BG },
    styles: { default: { document: { run: { font: 'Calibri', size: 22, color: P.INK } } } },
    sections: [{ properties: { page: { margin: { top: 1440, right: 1080, bottom: 1440, left: 1080 } } }, children }],
  });
  return await Packer.toBuffer(doc);
}

// ── POWERPOINT (pptxgenjs) — thème MODERNE piloté par la demande ──
// La palette vient de lib/fileThemes.mjs (resolveTheme), partagée par tous
// les formats. 17 presets nommés + sur-mesure (accent/mode), choisis par
// l'IA selon le prompt → le design se reflète vraiment dans le rendu.
function pptBullets(arr, max = 6) {
  return (Array.isArray(arr) ? arr : [])
    .map(b => String(b == null ? '' : b).replace(/\*\*/g, '').trim())
    .filter(Boolean)
    .slice(0, max);
}

export async function buildPpt(spec) {
  const slides = Array.isArray(spec.slides) ? spec.slides.slice(0, 12) : [];
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';        // 13.33 x 7.5 pouces
  pres.author = 'DinarGPT';
  pres.title = spec.title || 'Présentation DinarGPT';
  const P = resolveTheme(spec.theme), W = 13.33, H = 7.5, FONT = 'Calibri';

  const addFooter = (s, idx, total) => {
    s.addShape(pres.ShapeType.line, { x: 0.6, y: 6.92, w: W - 1.2, h: 0, line: { color: P.LINE, width: 1 } });
    s.addText('DinarGPT', { x: 0.6, y: 6.97, w: 4, h: 0.32, fontSize: 9, bold: true, color: P.ACCENT, fontFace: FONT });
    s.addText(`${idx} / ${total}`, { x: W - 1.8, y: 6.97, w: 1.2, h: 0.32, fontSize: 9, color: P.INK_SOFT, align: 'right', fontFace: FONT });
  };

  // ── Slide de couverture (panneau d'accent + titre fort) ──
  const cover = pres.addSlide();
  cover.background = { color: P.BG };
  cover.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: 4.7, h: H, fill: { color: P.ACCENT } });
  cover.addShape(pres.ShapeType.ellipse, { x: -1.25, y: 5.1, w: 3.5, h: 3.5, fill: { color: P.ACCENT_DK } }); // blob déco
  cover.addText('PRÉSENTATION', { x: 0.6, y: 0.7, w: 3.6, h: 0.4, fontSize: 12, bold: true, color: P.ON_ACCENT, charSpacing: 3, fontFace: FONT });
  cover.addText(String(spec.title || 'Présentation'), { x: 5.1, y: 2.05, w: 7.6, h: 2.2, fontSize: 40, bold: true, color: P.INK, fontFace: FONT, lineSpacingMultiple: 1.0 });
  cover.addShape(pres.ShapeType.rect, { x: 5.15, y: 4.2, w: 1.9, h: 0.07, fill: { color: P.ACCENT } });
  if (spec.subtitle) cover.addText(String(spec.subtitle), { x: 5.1, y: 4.45, w: 7.6, h: 1.4, fontSize: 18, color: P.INK_SOFT, fontFace: FONT });
  cover.addText('Généré par DinarGPT · dinargpt.com', { x: 5.1, y: 6.7, w: 7.6, h: 0.4, fontSize: 11, color: P.INK_SOFT, fontFace: FONT });

  const total = slides.length;
  slides.forEach((sl, i) => {
    const idx = i + 1;
    const bullets = pptBullets(sl.bullets, 6);
    const isSection = String(sl.layout || '').toLowerCase() === 'section' || bullets.length === 0;
    const s = pres.addSlide();

    if (isSection) {
      // ── Intertitre (rythme la présentation) ──
      s.background = { color: P.PANEL };
      s.addShape(pres.ShapeType.rect, { x: 0.62, y: 3.0, w: 0.22, h: 0.22, fill: { color: P.ACCENT } });
      s.addText(String(sl.title || ''), { x: 1.0, y: 2.65, w: 11.4, h: 1.4, fontSize: 32, bold: true, color: P.INK, fontFace: FONT });
      s.addShape(pres.ShapeType.rect, { x: 1.03, y: 4.1, w: 2.2, h: 0.07, fill: { color: P.ACCENT } });
      if (sl.subtitle) s.addText(String(sl.subtitle), { x: 1.03, y: 4.35, w: 10.4, h: 1.0, fontSize: 16, color: P.INK_SOFT, fontFace: FONT });
      addFooter(s, idx, total);
      return;
    }

    // ── Slide de contenu (titre + puces stylées) ──
    s.background = { color: P.BG };
    s.addShape(pres.ShapeType.ellipse, { x: 11.7, y: 5.75, w: 2.8, h: 2.8, fill: { color: P.ACCENT_SOFT } }); // déco coin
    s.addShape(pres.ShapeType.rect, { x: 0.62, y: 0.62, w: 0.2, h: 0.2, fill: { color: P.ACCENT } });          // kicker
    s.addText(String(sl.title || ''), { x: 0.95, y: 0.48, w: 11.6, h: 0.8, fontSize: 26, bold: true, color: P.INK, fontFace: FONT });
    s.addShape(pres.ShapeType.rect, { x: 0.64, y: 1.34, w: 1.7, h: 0.06, fill: { color: P.ACCENT } });          // filet titre
    if (sl.subtitle) s.addText(String(sl.subtitle), { x: 0.95, y: 1.42, w: 11.5, h: 0.4, fontSize: 13, italic: true, color: P.INK_SOFT, fontFace: FONT });
    s.addShape(pres.ShapeType.rect, { x: 0.64, y: 1.95, w: 0.06, h: 4.7, fill: { color: P.ACCENT_SOFT } });     // barre accent
    const items = bullets.map(b => ({
      text: b,
      options: { bullet: { code: '25AA', indent: 22 }, color: P.INK, fontSize: 17, paraSpaceAfter: 14, lineSpacingMultiple: 1.1, fontFace: FONT },
    }));
    s.addText(items, { x: 0.98, y: 1.9, w: 11.3, h: 4.9, valign: 'top' });
    addFooter(s, idx, total);
  });

  return await pres.write({ outputType: 'nodebuffer' });
}

// ── PDF (pdf-lib) — mise en page « rapport conçu » pilotée par le thème ─
function hexRgb(hex) { return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255); }

// WinAnsi (CP1252), l'encodage des polices standard pdf-lib, ne couvre PAS
// tout l'Unicode : un caractère non encodable (flèches, ✓, symboles math,
// emoji, arabe…) fait LEVER une exception et échouer toute la génération PDF.
// On translittère les symboles courants que l'IA produit, puis on neutralise
// le reste — pour ne JAMAIS renvoyer un 500 sur un simple « → ».
const PDF_CHAR_MAP = {
  '→': ' -> ', '⟶': ' -> ', '⇒': ' => ', '➜': ' -> ', '➔': ' -> ', '►': '-', '▶': '-', '»': '»',
  '←': ' <- ', '⇐': ' <= ', '↔': ' <-> ', '⇔': ' <=> ', '↑': '^', '↓': 'v',
  '◦': '-', '▪': '-', '▸': '-', '‣': '-', '∙': '-', '·': '·',
  '✓': 'OK', '✔': 'OK', '☑': 'OK', '✗': 'x', '✘': 'x', '✕': 'x', '✦': '*', '★': '*', '☆': '*', '➤': '-',
  '≤': '<=', '≥': '>=', '≠': '!=', '≈': '~', '√': 'sqrt', '∞': 'inf', '∑': 'somme', '∆': 'delta',
};
// Code points > 0xFF qui SONT encodables en WinAnsi (à conserver tels quels).
const PDF_HIGH_OK = new Set([0x20AC, 0x201A, 0x0192, 0x201E, 0x2026, 0x2020, 0x2021, 0x02C6, 0x2030, 0x0160, 0x2039, 0x0152, 0x017D, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2013, 0x2014, 0x02DC, 0x2122, 0x0161, 0x203A, 0x0153, 0x017E, 0x0178]);
function pdfSafe(s) {
  let out = "";
  for (const ch of String(s == null ? "" : s)) {
    if (PDF_CHAR_MAP[ch] != null) { out += PDF_CHAR_MAP[ch]; continue; }
    const cp = ch.codePointAt(0);
    if (cp === 0x200B || cp === 0xFEFF) continue;                                  // largeur nulle -> supprime
    else if (cp === 0x00A0 || cp === 0x2007 || cp === 0x2008 || cp === 0x2009 || cp === 0x202F) out += " "; // espaces fines -> normale
    else if (cp <= 0xFF || PDF_HIGH_OK.has(cp)) out += ch;
    else out += "?"; // emoji / CJK / arabe -> neutralise (sinon crash WinAnsi)
  }
  return out;
}
export async function buildPdf(spec) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const P = resolveTheme(spec.theme);
  const accent = hexRgb(P.ACCENT);
  const onAccent = hexRgb(P.ON_ACCENT);
  const INK = hexRgb(P.INK);
  const INK_SOFT = hexRgb(P.INK_SOFT);
  const PANEL = hexRgb(P.PANEL);
  const BG = P.BG === 'FFFFFF' ? null : hexRgb(P.BG);       // remplit le fond si non blanc (sombre OU teinté)
  const LINE = hexRgb(P.LINE);
  const BAND = hexRgb(mixHex(P.ACCENT, P.BG, P.mode === 'dark' ? 0.84 : 0.93)); // bande de tableau légère
  const margin = 56, pageW = 595.28, pageH = 841.89, contentW = pageW - margin * 2;
  const docTitle = String(spec.title || '');

  const wrap = (text, f, size, maxW) => {
    const words = pdfSafe(String(text)).replace(/\*\*/g, '').split(/\s+/); const lines = []; let cur = '';
    for (const w of words) { const test = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(test, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
    if (cur) lines.push(cur); return lines.length ? lines : [];
  };
  const trunc = (text, f, size, maxW) => {
    let s = pdfSafe(String(text == null ? '' : text)).replace(/\*\*/g, '');
    if (f.widthOfTextAtSize(s, size) <= maxW) return s;
    while (s && f.widthOfTextAtSize(s + '…', size) > maxW) s = s.slice(0, -1);
    return s + '…';
  };

  const pages = [];
  let page, y;
  const newPage = () => {
    page = pdf.addPage([pageW, pageH]);
    pages.push(page);
    if (BG) page.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: BG });
    page.drawRectangle({ x: 0, y: pageH - 6, width: pageW, height: 6, color: accent }); // bandeau d'identité
    if (pages.length > 1 && docTitle) { // en-tête courant (pages 2+)
      page.drawText(trunc(docTitle, font, 9, contentW), { x: margin, y: pageH - margin + 16, size: 9, font, color: INK_SOFT });
      page.drawLine({ start: { x: margin, y: pageH - margin + 10 }, end: { x: pageW - margin, y: pageH - margin + 10 }, thickness: 0.5, color: LINE });
    }
    y = pageH - margin - (pages.length > 1 ? 18 : 0);
  };
  const ensure = (need) => { if (y - need < margin) newPage(); };
  const draw = (text, { f = font, size = 11, color = INK, gap = 5, indent = 0 } = {}) => {
    for (const ln of wrap(text, f, size, contentW - indent)) { ensure(size + gap); page.drawText(ln, { x: margin + indent, y: y - size, size, font: f, color }); y -= size + gap; }
  };

  // Cartes KPI : valeur en gros (accent) + libellé doux, sur panneau bordé
  const drawKpi = (items) => {
    const list = (items || []).slice(0, 4); const n = list.length || 1;
    const gap = 12, cardW = (contentW - gap * (n - 1)) / n, cardH = 56;
    ensure(cardH + 8); const top = y;
    list.forEach((it, i) => {
      const x = margin + i * (cardW + gap);
      page.drawRectangle({ x, y: top - cardH, width: cardW, height: cardH, color: PANEL, borderColor: LINE, borderWidth: 0.5 });
      page.drawRectangle({ x, y: top - cardH, width: 3, height: cardH, color: accent }); // liseré accent
      page.drawText(trunc(it && it.value, bold, 18, cardW - 18), { x: x + 12, y: top - 28, size: 18, font: bold, color: accent });
      page.drawText(trunc(it && it.label, font, 9, cardW - 18), { x: x + 12, y: top - 46, size: 9, font, color: INK_SOFT });
    });
    y = top - cardH - 12;
  };

  // Encadré accentué (message clé / conclusion)
  const drawCallout = (b) => {
    const lines = wrap(b.text || '', font, 10.5, contentW - 26);
    const h = lines.length * 14 + 16; ensure(h + 6); const top = y;
    page.drawRectangle({ x: margin, y: top - h, width: contentW, height: h, color: BAND });
    page.drawRectangle({ x: margin, y: top - h, width: 4, height: h, color: accent });
    lines.forEach((ln, i) => page.drawText(ln, { x: margin + 16, y: top - 16 - i * 14, size: 10.5, font, color: INK }));
    y = top - h - 12;
  };

  // Tableau : largeurs régulières, retour à la ligne par mot, bandes alternées,
  // en-tête sur fond accent, en-tête répété en haut de chaque page.
  const drawTable = (b) => {
    const headers = (b.headers || []).map(h => String(h == null ? '' : h));
    const rows = (b.rows || []).map(r => Array.isArray(r) ? r : [r]);
    const n = Math.max(headers.length, ...rows.map(r => r.length), 1);
    const colW = contentW / n, padX = 6, padY = 5, fs = 9, lh = 12;
    const cellLines = (cells, f) => { const out = []; for (let i = 0; i < n; i++) out.push(wrap(cells[i] == null ? '' : cells[i], f, fs, colW - padX * 2)); return out; };
    const renderRow = (cells, { header = false, band = false } = {}) => {
      const f = header ? bold : font;
      const lines = cellLines(cells, f);
      const h = Math.max(1, ...lines.map(l => l.length)) * lh + padY * 2;
      if (y - h < margin) { newPage(); if (!header) renderRow(headers, { header: true }); }
      const top = y, bot = y - h;
      if (header) page.drawRectangle({ x: margin, y: bot, width: contentW, height: h, color: accent });
      else if (band) page.drawRectangle({ x: margin, y: bot, width: contentW, height: h, color: BAND });
      lines.forEach((cl, ci) => cl.forEach((ln, li) => page.drawText(ln, { x: margin + ci * colW + padX, y: top - padY - (li + 1) * lh + 3, size: fs, font: f, color: header ? onAccent : INK })));
      page.drawLine({ start: { x: margin, y: bot }, end: { x: margin + contentW, y: bot }, thickness: 0.5, color: LINE });
      y = bot;
    };
    renderRow(headers, { header: true });
    rows.forEach((r, ri) => renderRow(r, { band: ri % 2 === 1 }));
    y -= 12;
  };

  newPage();

  // ── Bloc titre (barre d'accent + sous-titre + filet) ──
  if (docTitle) {
    const tlines = wrap(docTitle, bold, 22, contentW - 16);
    const blockH = tlines.length * 27;
    ensure(blockH + 24);
    page.drawRectangle({ x: margin, y: y - blockH + 5, width: 5, height: blockH, color: accent });
    tlines.forEach((ln, i) => page.drawText(ln, { x: margin + 16, y: y - (i + 1) * 27 + 6, size: 22, font: bold, color: INK }));
    y -= blockH + 6;
    if (spec.subtitle) { draw(String(spec.subtitle), { size: 12, color: INK_SOFT, gap: 6, indent: 16 }); y -= 2; }
    page.drawLine({ start: { x: margin, y }, end: { x: pageW - margin, y }, thickness: 1.2, color: accent });
    y -= 18;
  }

  for (const b of spec.blocks || []) {
    if (b.type === 'heading') {
      const s = { 1: 16, 2: 14, 3: 12 }[b.level] || 14; y -= 6; ensure(s + 8);
      if (b.level <= 2) page.drawRectangle({ x: margin, y: y - s + 1, width: 3, height: s, color: accent });
      draw(b.text || '', { f: bold, size: s, color: (b.level <= 2 ? accent : INK), gap: 6, indent: b.level <= 2 ? 10 : 0 });
      y -= 2;
    }
    else if (b.type === 'kpi') drawKpi(b.items);
    else if (b.type === 'callout') drawCallout(b);
    else if (b.type === 'bullets') { for (const it of b.items || []) { ensure(14); page.drawRectangle({ x: margin + 3, y: y - 9, width: 3, height: 3, color: accent }); draw(String(it), { indent: 16, gap: 5 }); } y -= 4; }
    else if (b.type === 'divider') { y -= 6; ensure(10); page.drawLine({ start: { x: margin, y }, end: { x: pageW - margin, y }, thickness: 0.5, color: LINE }); y -= 12; }
    else if (b.type === 'table') drawTable(b);
    else draw(b.text || '', { gap: 5 });
  }

  // ── Pied de page : filet + identité + pagination (sur toutes les pages) ──
  const total = pages.length;
  pages.forEach((p, i) => {
    p.drawLine({ start: { x: margin, y: 40 }, end: { x: pageW - margin, y: 40 }, thickness: 0.5, color: LINE });
    p.drawText('DinarGPT · dinargpt.com', { x: margin, y: 28, size: 8, font, color: INK_SOFT });
    const pn = `Page ${i + 1} / ${total}`;
    p.drawText(pn, { x: pageW - margin - font.widthOfTextAtSize(pn, 8), y: 28, size: 8, font, color: INK_SOFT });
  });

  return Buffer.from(await pdf.save());
}

const BUILD = { word: buildWord, ppt: buildPpt, pdf: buildPdf };

// ── Handler ───────────────────────────────────────────────────────
export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée' });

  const user = await getUser(getBearer(req));
  if (!user) return sendJson(res, 401, { error: 'Non authentifié' });

  const plan = normalizePlan(user.plan);
  if (plan === 'standard') {
    return sendJson(res, 403, { error: 'La génération de fichiers est réservée aux paliers Pro et Expert.', upgrade: true });
  }

  const limit = limitsForPlan(plan).premiumPerDay;
  const q = await checkPremium(user.id, limit);
  if (q.enforced && !q.allowed) {
    return sendJson(res, 429, { error: 'Quota de génération atteint pour aujourd\'hui — passe à un palier supérieur.', upgrade: true });
  }

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }
  const format = String(body.format || '').toLowerCase();
  const prompt = String(body.prompt || '').trim();
  const content = String(body.content || '').trim();
  if (!FORMATS[format]) return sendJson(res, 400, { error: 'format inconnu (word|ppt|pdf)' });
  if (!prompt && !content) return sendJson(res, 400, { error: 'Demande vide.' });

  console.log('[docgen] requête', { format, promptChars: prompt.length, contentChars: content.length });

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
        { role: 'system', content: SYS[format] },
        { role: 'user', content: `DEMANDE: ${prompt || '(structurer le contenu fourni)'}\n\nCONTENU :\n${content}`.slice(0, 16000) },
      ],
    });
    spec = extractJson(out);
  } catch (e) {
    // Étape 8 : structuration IA échouée (JSON invalide, timeout…) → on
    // construit quand même le document à partir du texte disponible au
    // lieu de renvoyer une erreur (le bouton ne doit jamais "ne rien faire").
    console.log('[docgen] structuration IA échouée, fallback texte brut:', String(e.message || e).slice(0, 200));
    spec = buildFallbackSpec(format, { prompt, content });
    specSource = 'fallback';
  }
  console.log('[docgen] spec prête', { format, source: specSource, items: (spec.blocks || spec.slides || []).length });

  // 2) Rendu + renvoi base64
  try {
    const buf = await BUILD[format](spec);
    await incrPremium(user.id);
    let file_name = spec.file_name || 'dinargpt';
    const ext = FORMATS[format].ext;
    if (!new RegExp('\\.' + ext + '$', 'i').test(file_name)) file_name += '.' + ext;
    return sendJson(res, 200, {
      file_name,
      file_base64: Buffer.from(buf).toString('base64'),
      mime_type: FORMATS[format].mime,
    });
  } catch (e) {
    return sendJson(res, 500, { error: 'Échec de génération du fichier.', detail: String(e.message || e).slice(0, 300) });
  }
}
