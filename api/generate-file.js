// ════════════════════════════════════════════════════════════════
// api/generate-file.js — Génération de fichiers côté serveur (Voie A)
//
// Voie A (templates maison, qualité 100 % sous notre contrôle) :
//   • excel → ExcelJS   • word → docx
//   • pdf   → pdf-lib    • ppt  → pptxgenjs
// L'étape de structuration (texte → JSON) passe par AI/ML API (clé
// serveur). Réservé aux paliers Pro & Expert.
//
// Voie B (code_execution + base64) : disponible via ?voie=B,
// expérimentale (cf. note en bas) — non utilisée par défaut.
// ════════════════════════════════════════════════════════════════

import ExcelJS from 'exceljs';
import { Document, Packer, Paragraph, TextRun } from 'docx';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import PptxGenJS from 'pptxgenjs';

import { getBearer, getUser } from '../lib/auth.mjs';
import { normalizePlan, MODELS } from '../lib/models.mjs';
import { chatComplete } from '../lib/aimlapi.mjs';

export const config = { api: { bodyParser: { sizeLimit: '4mb' } } };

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
function sendFile(res, buffer, filename, mime) {
  res.statusCode = 200;
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer));
}

function extractJson(text) {
  const clean = String(text).replace(/```json/gi, '').replace(/```/g, '').trim();
  const start = clean.indexOf('{');
  const end = clean.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('Réponse JSON introuvable');
  return JSON.parse(clean.slice(start, end + 1));
}

// ── EXCEL (Voie A) ────────────────────────────────────────────────
function parseMarkdownTable(text) {
  const lines = String(text).split('\n').filter(l => l.includes('|'));
  const rows = lines
    .filter(l => !/^\s*\|?[-:\s|]+\|?\s*$/.test(l)) // retire la ligne de séparation
    .map(l => l.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim()));
  return rows.filter(r => r.length > 1);
}

async function buildExcel(content, aiColor) {
  let rows = parseMarkdownTable(content);
  if (rows.length < 2) {
    const out = await chatComplete({
      model: MODELS.fast_default,
      messages: [{
        role: 'user',
        content:
          'Analyse ce contenu et retourne UNIQUEMENT un JSON valide ' +
          '{"title":"...","headers":["Col1","Col2"],"rows":[["v1","v2"]]}. Contenu: ' + content,
      }],
    });
    const data = extractJson(out);
    if (!Array.isArray(data.headers) || !Array.isArray(data.rows)) {
      throw new Error('Structure Excel invalide');
    }
    rows = [data.headers, ...data.rows.map(r => (Array.isArray(r) ? r : [r]))];
  }

  const wb = new ExcelJS.Workbook();
  wb.creator = 'DinarGPT';
  const ws = wb.addWorksheet('DinarGPT Export', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  ws.addRows(rows);

  const header = ws.getRow(1);
  header.height = 22;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 12 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + aiColor } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF000000' } } };
  });
  for (let r = 2; r <= rows.length; r++) {
    const row = ws.getRow(r);
    row.eachCell((cell) => {
      cell.alignment = { vertical: 'middle' };
      if (r % 2 === 0) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8F9FA' } };
      }
    });
  }
  ws.columns.forEach((col, i) => {
    let max = 12;
    rows.forEach(r => { if (r[i]) max = Math.max(max, String(r[i]).length + 4); });
    col.width = Math.min(max, 60);
  });

  return Buffer.from(await wb.xlsx.writeBuffer());
}

// ── WORD (Voie A) — markdown → docx ───────────────────────────────
function mdRuns(line) {
  // gère **gras**
  return line.split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map(p =>
    p.startsWith('**') && p.endsWith('**')
      ? new TextRun({ text: p.slice(2, -2), bold: true, size: 22 })
      : new TextRun({ text: p, size: 22 })
  );
}
async function buildWord(content, aiColor) {
  const children = [];
  for (const line of String(content).split('\n')) {
    const t = line.trim();
    if (!t) { children.push(new Paragraph({ spacing: { after: 120 } })); continue; }
    if (t.startsWith('### ')) {
      children.push(new Paragraph({ children: [new TextRun({ text: t.slice(4), bold: true, size: 24 })], spacing: { before: 200, after: 80 } }));
    } else if (t.startsWith('## ')) {
      children.push(new Paragraph({ children: [new TextRun({ text: t.slice(3), bold: true, size: 28, color: aiColor })], spacing: { before: 300, after: 120 } }));
    } else if (t.startsWith('# ')) {
      children.push(new Paragraph({
        children: [new TextRun({ text: t.slice(2), bold: true, size: 36, color: aiColor })],
        spacing: { before: 400, after: 200 },
        border: { bottom: { color: aiColor, size: 6, style: 'single', space: 1 } },
      }));
    } else if (t.startsWith('- ') || t.startsWith('* ')) {
      children.push(new Paragraph({ children: [new TextRun({ text: '• ' + t.slice(2), size: 22 })], indent: { left: 360 }, spacing: { after: 60 } }));
    } else {
      children.push(new Paragraph({ children: mdRuns(t), spacing: { after: 100 } }));
    }
  }
  const doc = new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } },
    sections: [{ properties: { page: { margin: { top: 1440, right: 1080, bottom: 1440, left: 1080 } } }, children }],
  });
  return await Packer.toBuffer(doc);
}

// ── PDF (Voie A) — markdown → pdf-lib (rendu basique, sans police externe) ──
async function buildPdf(content, aiColorHex) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const accent = hexToRgb(aiColorHex);
  const margin = 56;
  const pageW = 595.28, pageH = 841.89; // A4
  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;

  const ensure = (need) => { if (y - need < margin) { page = pdf.addPage([pageW, pageH]); y = pageH - margin; } };
  const wrap = (text, f, size, maxW) => {
    const words = String(text).split(/\s+/);
    const lines = []; let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (f.widthOfTextAtSize(test, size) > maxW && cur) { lines.push(cur); cur = w; }
      else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  };
  const draw = (text, { f = font, size = 11, color = rgb(0.13, 0.13, 0.13), gap = 4, indent = 0 } = {}) => {
    for (const ln of wrap(text, f, size, pageW - margin * 2 - indent)) {
      ensure(size + gap);
      page.drawText(ln, { x: margin + indent, y: y - size, size, font: f, color });
      y -= size + gap;
    }
  };

  for (const raw of String(content).split('\n')) {
    const t = raw.trim();
    if (!t) { y -= 8; continue; }
    if (t.startsWith('# ')) { y -= 6; draw(t.slice(2), { f: bold, size: 20, color: accent, gap: 8 }); }
    else if (t.startsWith('## ')) draw(t.slice(3), { f: bold, size: 15, color: accent, gap: 6 });
    else if (t.startsWith('### ')) draw(t.slice(4), { f: bold, size: 13, gap: 5 });
    else if (t.startsWith('- ') || t.startsWith('* ')) draw('•  ' + t.slice(2).replace(/\*\*/g, ''), { indent: 14 });
    else draw(t.replace(/\*\*/g, ''), {});
  }
  return Buffer.from(await pdf.save());
}
function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return rgb(parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255);
}

// ── POWERPOINT (Voie A) ───────────────────────────────────────────
async function buildPpt(content, aiColorHex) {
  const out = await chatComplete({
    model: MODELS.fast_default,
    messages: [{
      role: 'user',
      content:
        'Analyse ce contenu et retourne UNIQUEMENT un JSON ' +
        '{"title":"...","slides":[{"title":"...","bullets":["..."]}]} (max 8 slides). Contenu: ' + content,
    }],
  });
  const data = extractJson(out);
  const slides = Array.isArray(data.slides) ? data.slides : [];

  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_WIDE';
  pres.author = 'DinarGPT';
  pres.title = data.title || 'Présentation DinarGPT';

  const title = pres.addSlide();
  title.background = { color: '0A0A0A' };
  title.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '100%', h: '8%', fill: { color: aiColorHex } });
  title.addText(data.title || 'Présentation', { x: '5%', y: '35%', w: '90%', h: '25%', fontSize: 40, bold: true, color: 'FFFFFF', align: 'center' });
  title.addText('Généré par DinarGPT · dinargpt.com', { x: '5%', y: '75%', w: '90%', h: '10%', fontSize: 14, color: aiColorHex, align: 'center' });

  slides.forEach((sl, idx) => {
    const s = pres.addSlide();
    s.background = { color: '0A0A0A' };
    s.addShape(pres.ShapeType.rect, { x: 0, y: 0, w: '0.8%', h: '100%', fill: { color: aiColorHex } });
    s.addText(sl.title || '', { x: '3%', y: '4%', w: '94%', h: '12%', fontSize: 24, bold: true, color: 'FFFFFF' });
    const bullets = (sl.bullets || []).slice(0, 6).map(b => ({ text: String(b), options: { bullet: true, color: 'DDDDDD', fontSize: 16 } }));
    if (bullets.length) s.addText(bullets, { x: '5%', y: '20%', w: '90%', h: '70%', valign: 'top', paraSpaceAfter: 10 });
    s.addText(`${idx + 1} / ${slides.length}`, { x: '85%', y: '92%', w: '12%', h: '5%', fontSize: 10, color: '666666', align: 'right' });
  });

  return await pres.write({ outputType: 'nodebuffer' });
}

// ── Handler ───────────────────────────────────────────────────────
const FORMATS = {
  excel: { ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', build: buildExcel },
  word:  { ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', build: buildWord },
  pdf:   { ext: 'pdf',  mime: 'application/pdf', build: buildPdf },
  ppt:   { ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', build: buildPpt },
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return sendJson(res, 405, { error: 'Méthode non autorisée' });

  const user = await getUser(getBearer(req));
  if (!user) return sendJson(res, 401, { error: 'Non authentifié' });

  // Génération de fichiers réservée à Pro & Expert (§4)
  const plan = normalizePlan(user.plan);
  if (plan === 'standard') {
    return sendJson(res, 403, { error: 'La génération de fichiers est réservée aux paliers Pro et Expert.' });
  }

  let body;
  try { body = await readBody(req); } catch { return sendJson(res, 400, { error: 'JSON invalide' }); }
  const { content = '', format = '', aiColor = '10a37f' } = body;
  const fmt = FORMATS[format];
  if (!fmt) return sendJson(res, 400, { error: 'format inconnu (excel|word|pdf|ppt)' });
  if (!content.trim()) return sendJson(res, 400, { error: 'content vide' });

  const color = String(aiColor).replace('#', '').slice(0, 6) || '10a37f';

  try {
    const buffer = await fmt.build(content, color);
    return sendFile(res, buffer, `dinargpt-export.${fmt.ext}`, fmt.mime);
  } catch (e) {
    return sendJson(res, 500, { error: 'Échec de génération', detail: String(e.message || e).slice(0, 400) });
  }
}

// ────────────────────────────────────────────────────────────────
// NOTE Voie B (code_execution + base64) — expérimentale
// ----------------------------------------------------------------
// Le support AI/ML API a confirmé que `code_execution` tourne sur
// claude-opus-4-8 mais SANS endpoint public de download par file_id ;
// le contournement = demander au modèle de renvoyer le fichier encodé
// base64 dans un bloc JSON {file_name, file_base64, mime_type}.
// À brancher ici en fallback une fois le format d'outil validé en
// conditions réelles (clé + quota), pour les demandes non standard où
// un template figé ne suffit pas. Laisser Voie A en filet de sécurité.
// ────────────────────────────────────────────────────────────────
