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
  "theme": { "accent":"<hex 6 sans #>", "mode":"light|dark" },
  "blocks": [
    { "type": "heading", "level": 1, "text": "..." },
    { "type": "paragraph", "text": "Texte. Tu peux mettre du **gras**." },
    { "type": "bullets", "items": ["...", "..."] },
    { "type": "table", "headers": ["Col1","Col2"], "rows": [["a","b"]] }
  ]
}
DESIGN : déduis "theme" de la DEMANDE. Couleur citée → "accent" en hex
(bleu=2563EB, violet=7C3AED, indigo=4F46E5, rouge=DC2626, orange=EA580C, turquoise=0D9488,
vert=0B6E4F, ambre=D97706, gris/corporate=334155, noir/élégant=111827).
« sombre / dark » → "mode":"dark" (sinon "light"). Aucun design précisé → {"accent":"0B6E4F","mode":"light"}.`;

const SYS = {
  word:
`Tu es le moteur de documents Word de DinarGPT. Comprends l'INTENTION (lettre, contrat, rapport,
CV, devis, note…) et structure un document PROFESSIONNEL clair et complet.
${DOC_BLOCKS_SCHEMA}
Règles : titre clair, sections avec "heading", paragraphes aérés, listes en "bullets",
données chiffrées en "table". Rédige en français. AUCUN texte hors du JSON.`,
  pdf:
`Tu es le moteur de documents PDF de DinarGPT. Comprends l'INTENTION et produis un document
PROFESSIONNEL bien structuré.
${DOC_BLOCKS_SCHEMA}
Règles : titre, sections "heading", paragraphes, "bullets", "table" si données. Français.
AUCUN texte hors du JSON.`,
  ppt:
`Tu es le moteur de présentations PowerPoint de DinarGPT. Tu produis des slides au design MODERNE et
professionnel (thème clair, accents colorés, titres percutants, rythme visuel). Comprends l'INTENTION
et structure une présentation claire et convaincante.
Réponds UNIQUEMENT avec un JSON valide :
{ "file_name":"<nom_fr>", "title":"<titre accrocheur>", "subtitle":"<sous-titre court>",
  "theme": { "accent":"<hex 6 sans #>", "mode":"light|dark" },
  "slides":[ { "title":"...", "subtitle":"(optionnel)", "layout":"bullets|section", "bullets":["...","..."] } ] }
DESIGN — IMPORTANT : déduis "theme" de la DEMANDE de l'utilisateur.
- S'il mentionne une couleur → règle "accent" sur le bon code hex :
  bleu=2563EB, violet=7C3AED, indigo=4F46E5, rouge=DC2626, orange=EA580C, rose=DB2777,
  turquoise=0D9488, vert=0B6E4F, ambre=D97706, gris/corporate=334155, noir/élégant=111827.
- S'il dit « sombre / dark / fond noir » → "mode":"dark" ; sinon "mode":"light".
- S'il ne précise aucun design → défaut { "accent":"0B6E4F", "mode":"light" }.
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
// **gras** → runs docx
function mdRuns(line, baseSize = 22) {
  return String(line).split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p =>
    p.startsWith('**') && p.endsWith('**')
      ? new TextRun({ text: p.slice(2, -2), bold: true, size: baseSize })
      : new TextRun({ text: p, size: baseSize })
  );
}

// ── WORD (docx) ───────────────────────────────────────────────────
function docxTable(b, accent = ACCENT) {
  const headers = b.headers || [];
  const rows = b.rows || [];
  const headRow = new TableRow({
    tableHeader: true,
    children: headers.map(h => new TableCell({
      shading: { fill: accent, type: ShadingType.CLEAR, color: 'auto' },
      children: [new Paragraph({ children: [new TextRun({ text: String(h), bold: true, color: 'FFFFFF', size: 20 })] })],
    })),
  });
  const bodyRows = rows.map(r => new TableRow({
    children: (Array.isArray(r) ? r : [r]).map(c => new TableCell({
      children: [new Paragraph({ children: [new TextRun({ text: c == null ? '' : String(c), size: 20 })] })],
    })),
  }));
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [headRow, ...bodyRows] });
}
export async function buildWord(spec) {
  const accent = normHex(spec.theme && spec.theme.accent, ACCENT);
  const children = [];
  if (spec.title) {
    children.push(new Paragraph({
      children: [new TextRun({ text: String(spec.title), bold: true, size: 36, color: accent })],
      spacing: { after: 240 },
      border: { bottom: { color: accent, size: 8, style: BorderStyle.SINGLE, space: 2 } },
    }));
  }
  for (const b of spec.blocks || []) {
    if (b.type === 'heading') {
      const size = { 1: 30, 2: 26, 3: 22 }[b.level] || 26;
      children.push(new Paragraph({
        children: [new TextRun({ text: String(b.text || ''), bold: true, size, color: (b.level <= 2 ? accent : '222222') })],
        spacing: { before: 240, after: 100 },
      }));
    } else if (b.type === 'bullets') {
      for (const it of b.items || []) {
        children.push(new Paragraph({ children: [new TextRun({ text: String(it), size: 22 })], bullet: { level: 0 }, spacing: { after: 60 } }));
      }
    } else if (b.type === 'table') {
      children.push(docxTable(b, accent));
      children.push(new Paragraph({ spacing: { after: 120 } }));
    } else {
      children.push(new Paragraph({ children: mdRuns(b.text || ''), spacing: { after: 120 } }));
    }
  }
  const doc = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, right: 1080, bottom: 1440, left: 1080 } } }, children }],
  });
  return await Packer.toBuffer(doc);
}

// ── POWERPOINT (pptxgenjs) — thème MODERNE piloté par la demande ──
// Le THÈME (couleur d'accent + mode clair/sombre) est déduit du prompt
// utilisateur par l'IA (champ spec.theme) puis appliqué ici. Fini le
// « texte sur fond noir » figé : si l'utilisateur demande « bleu »,
// « sombre », « corporate violet »… ça se reflète vraiment dans le rendu.

// Valide un code hex 6 chiffres (sans/avec #) → MAJUSCULES, sinon fallback.
function normHex(h, fallback) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(h || '').trim());
  return m ? m[1].toUpperCase() : fallback;
}
// Mélange linéaire a→b (t=0 → a, t=1 → b). Sert à dériver accent foncé / teinte.
function mixHex(a, b, t) {
  const pa = [0, 2, 4].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [0, 2, 4].map(i => parseInt(b.slice(i, i + 2), 16));
  return pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
// Construit une palette COMPLÈTE depuis le thème demandé (accent + mode).
// mode "dark" = ardoise profonde ÉLÉGANTE (jamais du noir brut), texte clair.
function resolvePptTheme(theme = {}) {
  const accent = normHex(theme && theme.accent, ACCENT);
  const dark = String((theme && theme.mode) || '').toLowerCase() === 'dark';
  if (dark) {
    const BG = '0F172A';
    return {
      BG, PANEL: '1E293B', INK: 'F1F5F9', INK_SOFT: '94A3B8', LINE: '334155', ON_ACCENT: 'FFFFFF',
      ACCENT: accent, ACCENT_DK: mixHex(accent, '000000', 0.25), ACCENT_SOFT: mixHex(accent, BG, 0.62),
    };
  }
  const BG = 'FFFFFF';
  return {
    BG, PANEL: 'F4F6F8', INK: '1F2933', INK_SOFT: '52606D', LINE: 'E4E7EB', ON_ACCENT: 'FFFFFF',
    ACCENT: accent, ACCENT_DK: mixHex(accent, '000000', 0.22), ACCENT_SOFT: mixHex(accent, 'FFFFFF', 0.86),
  };
}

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
  const P = resolvePptTheme(spec.theme), W = 13.33, H = 7.5, FONT = 'Calibri';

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

// ── PDF (pdf-lib) ─────────────────────────────────────────────────
function hexRgb(hex) { return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255); }
export async function buildPdf(spec) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const accent = hexRgb(normHex(spec.theme && spec.theme.accent, ACCENT));
  const dark = String((spec.theme && spec.theme.mode) || '').toLowerCase() === 'dark';
  const INK = dark ? rgb(0.90, 0.93, 0.96) : rgb(0.13, 0.13, 0.13);
  const BG = dark ? rgb(0.059, 0.090, 0.165) : null;        // 0F172A (ardoise) si sombre
  const LINE = dark ? rgb(0.30, 0.36, 0.45) : rgb(0.85, 0.85, 0.85);
  const margin = 56, pageW = 595.28, pageH = 841.89;
  const newPage = () => { const p = pdf.addPage([pageW, pageH]); if (BG) p.drawRectangle({ x: 0, y: 0, width: pageW, height: pageH, color: BG }); return p; };
  let page = newPage();
  let y = pageH - margin;
  const ensure = (need) => { if (y - need < margin) { page = newPage(); y = pageH - margin; } };
  const wrap = (text, f, size, maxW) => {
    const words = String(text).replace(/\*\*/g, '').split(/\s+/); const lines = []; let cur = '';
    for (const w of words) { const test = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(test, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
    if (cur) lines.push(cur); return lines;
  };
  const draw = (text, { f = font, size = 11, color = INK, gap = 5, indent = 0 } = {}) => {
    for (const ln of wrap(text, f, size, pageW - margin * 2 - indent)) { ensure(size + gap); page.drawText(ln, { x: margin + indent, y: y - size, size, font: f, color }); y -= size + gap; }
  };
  const drawTable = (b) => {
    const headers = b.headers || []; const rows = b.rows || [];
    const n = Math.max(headers.length, 1); const tableW = pageW - margin * 2; const colW = tableW / n; const rowH = 18;
    const drawRow = (cells, { fill = null, f = font, color = INK } = {}) => {
      ensure(rowH + 2);
      if (fill) page.drawRectangle({ x: margin, y: y - rowH, width: tableW, height: rowH, color: fill });
      cells.forEach((c, i) => {
        let txt = String(c == null ? '' : c);
        while (txt && f.widthOfTextAtSize(txt, 9) > colW - 8) txt = txt.slice(0, -1);
        page.drawText(txt, { x: margin + i * colW + 4, y: y - rowH + 5, size: 9, font: f, color });
      });
      page.drawLine({ start: { x: margin, y: y - rowH }, end: { x: margin + tableW, y: y - rowH }, thickness: 0.5, color: LINE });
      y -= rowH;
    };
    drawRow(headers, { fill: accent, f: bold, color: rgb(1, 1, 1) });
    rows.forEach(r => drawRow(Array.isArray(r) ? r : [r]));
    y -= 8;
  };

  if (spec.title) { y -= 4; draw(spec.title, { f: bold, size: 20, color: accent, gap: 10 }); }
  for (const b of spec.blocks || []) {
    if (b.type === 'heading') { const s = { 1: 16, 2: 14, 3: 12 }[b.level] || 14; y -= 4; draw(b.text || '', { f: bold, size: s, color: (b.level <= 2 ? accent : INK), gap: 6 }); }
    else if (b.type === 'bullets') { for (const it of b.items || []) draw('•  ' + String(it), { indent: 14, gap: 4 }); y -= 4; }
    else if (b.type === 'table') drawTable(b);
    else draw(b.text || '', { gap: 5 });
  }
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
