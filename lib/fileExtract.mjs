// ════════════════════════════════════════════════════════════════
// lib/fileExtract.mjs — Extraction de contenu (Excel/CSV/PDF/Word/PPT)
//
// Module partagé par api/files/extract.js (production) et
// api/dev-test-extract.js (DEV TEST FILES, sans IA). Lit un buffer +
// un nom de fichier, détecte le format via l'extension et renvoie :
//   { type, file_name, summary, content, meta }
// - "summary"  : phrase courte décrivant le fichier (affichable telle quelle)
// - "content"  : texte exploitable par l'IA (tronqué à MAX_CONTENT_CHARS)
// - "meta"     : infos structurées (feuilles, stats, pages, slides…)
// ════════════════════════════════════════════════════════════════

import ExcelJS from 'exceljs';
import mammoth from 'mammoth';
import JSZip from 'jszip';
import { Readable } from 'node:stream';

// pdfjs-dist (legacy build) référence DOMMatrix/ImageData/Path2D dès le
// chargement du module pour ses polyfills canvas (@napi-rs/canvas non
// installé — on ne fait QUE de l'extraction de texte, pas de rendu). Sans ces
// stubs, l'import plante tout le process Node ("ReferenceError: DOMMatrix is
// not defined") avant même d'atteindre notre code, et /api/files/extract
// renvoie une page d'erreur HTML générique au lieu de JSON. On définit donc
// ces globals AVANT d'importer pdfjs-dist (import dynamique, non hissé).
if (typeof globalThis.DOMMatrix === 'undefined') globalThis.DOMMatrix = class DOMMatrix {};
if (typeof globalThis.ImageData === 'undefined') globalThis.ImageData = class ImageData {};
if (typeof globalThis.Path2D === 'undefined') globalThis.Path2D = class Path2D {};

let pdfjsLibPromise;
function loadPdfjs() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = (async () => {
      // En Node, pdfjs v6 charge un « fake worker » qui fait
      // `await import('./pdf.worker.mjs')`. Sur Vercel ce chemin n'est PAS
      // bundlé (import dynamique non tracé) -> « Setting up fake worker
      // failed: Cannot find module .../pdf.worker.mjs » -> 500.
      // Parade : on charge nous-mêmes le worker (specifier littéral = tracé
      // et bundlé par Vercel) et on l'expose via globalThis.pdfjsWorker.
      // pdfjs détecte ce handler « main thread » et n'essaie alors PLUS
      // l'import dynamique défaillant (cf. PDFWorker._setupFakeWorkerGlobal).
      if (!globalThis.pdfjsWorker) {
        globalThis.pdfjsWorker = await import('pdfjs-dist/legacy/build/pdf.worker.mjs');
      }
      return import('pdfjs-dist/legacy/build/pdf.mjs');
    })();
  }
  return pdfjsLibPromise;
}

export const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 Mo

// Extensions acceptées (whitelist stricte — exclut .xlsm/.docm/.pptm
// et tout autre format pouvant embarquer des macros/scripts).
export const ALLOWED_EXTENSIONS = ['xlsx', 'xls', 'csv', 'pdf', 'docx', 'pptx'];

const MAX_CONTENT_CHARS = 12000; // cohérent avec la troncature des pièces jointes texte (app.html)

// ── Sanitisation du nom de fichier ─────────────────────────────────
export function sanitizeFilename(name) {
  const base = String(name || 'fichier')
    .replace(/[\\/]/g, '_')
    .replace(/[^\p{L}\p{N}._\-\s]/gu, '')
    .trim()
    .slice(0, 150);
  return base || 'fichier';
}

export function getExtension(name) {
  const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
}

function truncate(text, max = MAX_CONTENT_CHARS) {
  const s = String(text || '');
  if (s.length <= max) return s;
  return s.slice(0, max) + `\n\n[... contenu tronqué à ${max} caractères ...]`;
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// ── Excel / CSV ─────────────────────────────────────────────────────
function cellToValue(v) {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if ('result' in v) return cellToValue(v.result); // cellule formule
    if (Array.isArray(v.richText)) return v.richText.map((rt) => rt.text).join('');
    if ('text' in v) return cellToValue(v.text); // hyperlien {text, hyperlink}
    return '';
  }
  return v;
}

async function extractExcel(buffer, ext, file_name) {
  const wb = new ExcelJS.Workbook();
  if (ext === 'csv') {
    await wb.csv.read(Readable.from(buffer));
  } else {
    await wb.xlsx.load(buffer);
  }

  const sheets = [];
  const contentParts = [];

  wb.eachSheet((ws) => {
    const allRows = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      allRows.push(row.values.slice(1).map(cellToValue));
    });
    if (!allRows.length) return;

    // Ignore une éventuelle ligne TITRE en tête (cellule fusionnée sur
    // toute la largeur → ExcelJS répète sa valeur dans chaque colonne).
    let headerIdx = 0;
    if (allRows[0].length > 1 && allRows.length > 1 && allRows[0].every((v) => v === allRows[0][0])) {
      headerIdx = 1;
    }

    const headers = allRows[headerIdx].map((h) => String(h ?? '').trim() || '(sans titre)');
    let dataRows = allRows.slice(headerIdx + 1);
    const colCount = headers.length;

    // Exclut une éventuelle ligne TOTAL finale (déjà une somme) des statistiques.
    if (dataRows.length && /^(total|totaux|sous-total)/i.test(String(dataRows[dataRows.length - 1][0] ?? ''))) {
      dataRows = dataRows.slice(0, -1);
    }

    const stats = headers
      .map((h, i) => {
        const vals = dataRows.map((r) => r[i]).filter((v) => typeof v === 'number' && isFinite(v));
        if (!vals.length) return null;
        const sum = vals.reduce((a, b) => a + b, 0);
        return {
          column: h,
          count: vals.length,
          sum: round2(sum),
          avg: round2(sum / vals.length),
          min: round2(Math.min(...vals)),
          max: round2(Math.max(...vals)),
        };
      })
      .filter(Boolean);

    sheets.push({ name: ws.name, rowCount: dataRows.length, colCount, headers, stats });

    const preview = dataRows.slice(0, 15);
    let table = `### Feuille "${ws.name}" (${dataRows.length} ligne(s), ${colCount} colonne(s))\n\n`;
    table += '| ' + headers.join(' | ') + ' |\n';
    table += '| ' + headers.map(() => '---').join(' | ') + ' |\n';
    for (const r of preview) {
      table += '| ' + headers.map((_, i) => String(r[i] ?? '')).join(' | ') + ' |\n';
    }
    if (dataRows.length > preview.length) {
      table += `\n_(+${dataRows.length - preview.length} ligne(s) supplémentaire(s) non affichée(s))_\n`;
    }
    if (stats.length) {
      table += '\nStatistiques :\n';
      for (const s of stats) {
        table += `- ${s.column} : somme=${s.sum}, moyenne=${s.avg}, min=${s.min}, max=${s.max} (sur ${s.count} valeur(s))\n`;
      }
    }
    contentParts.push(table);
  });

  const summary = sheets.length
    ? `Fichier ${ext.toUpperCase()} avec ${sheets.length} feuille(s) : ` +
      sheets.map((s) => `"${s.name}" (${s.rowCount} lignes × ${s.colCount} colonnes)`).join(', ') + '.'
    : `Fichier ${ext.toUpperCase()} vide ou illisible.`;

  return {
    type: 'excel',
    file_name,
    summary,
    content: truncate(contentParts.join('\n\n')),
    meta: { sheets },
  };
}

// ── PDF (pdfjs-dist, build legacy compatible Node) ────────────────
async function extractPdf(buffer, file_name) {
  console.log('[extract] pdf parser start', file_name);
  let doc, text;
  try {
    const pdfjsLib = await loadPdfjs();
    doc = await pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      disableWorker: true,
      isEvalSupported: false,
      verbosity: 0, // évite les avertissements pdf.js (ex. standardFontDataUrl) sans impacter l'extraction
    }).promise;

    text = '';
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((it) => it.str).join(' ') + '\n\n';
    }
    text = text.trim();
  } catch (e) {
    console.log('[extract] pdf parser fail', String(e.message || e).slice(0, 300));
    throw e;
  }
  console.log('[extract] pdf parser success', { pages: doc.numPages, chars: text.length });

  return {
    type: 'pdf',
    file_name,
    summary: `Document PDF de ${doc.numPages} page(s), ${text.length} caractère(s) de texte extraits.`,
    content: truncate(text),
    meta: { numPages: doc.numPages, charCount: text.length },
  };
}

// ── Word (.docx, mammoth) ──────────────────────────────────────────
async function extractDocx(buffer, file_name) {
  const result = await mammoth.extractRawText({ buffer });
  const text = String(result.value || '').trim();
  return {
    type: 'docx',
    file_name,
    summary: `Document Word, ${text.length} caractère(s) de texte extraits.`,
    content: truncate(text),
    meta: { charCount: text.length },
  };
}

// ── PowerPoint (.pptx, JSZip + lecture XML des slides) ────────────
async function extractPptx(buffer, file_name) {
  const zip = await JSZip.loadAsync(buffer);
  const slideFiles = Object.keys(zip.files)
    .filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml/)[1], 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml/)[1], 10);
      return na - nb;
    });

  const slides = [];
  for (const f of slideFiles) {
    const xml = await zip.files[f].async('string');
    let title = '';
    const spBlocks = xml.split('<p:sp>').slice(1);
    for (const sp of spBlocks) {
      if (/<p:ph[^>]*type="(title|ctrTitle)"/.test(sp)) {
        title = [...sp.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]).join(' ').trim();
        break;
      }
    }
    const allTextRuns = [...xml.matchAll(/<a:t>([^<]*)<\/a:t>/g)].map((m) => m[1]);
    if (!title && allTextRuns.length) title = allTextRuns[0].trim(); // à défaut de placeholder, 1er texte = titre probable
    slides.push({ title, text: allTextRuns.join(' ').trim() });
  }

  const content = slides
    .map((s, i) => `Slide ${i + 1}${s.title ? ' — ' + s.title : ''}:\n${s.text}`)
    .join('\n\n');

  return {
    type: 'pptx',
    file_name,
    summary: `Présentation PowerPoint, ${slides.length} diapositive(s).`,
    content: truncate(content),
    meta: { slideCount: slides.length, slides: slides.map((s, i) => ({ index: i + 1, title: s.title })) },
  };
}

// ── Point d'entrée ───────────────────────────────────────────────
export async function extractFile({ buffer, filename }) {
  const ext = getExtension(filename);
  const file_name = sanitizeFilename(filename);

  if (ext === 'xlsx' || ext === 'csv') return extractExcel(buffer, ext, file_name);
  if (ext === 'xls') {
    return {
      type: 'excel',
      file_name,
      summary: 'Fichier .xls (format Excel 97-2003) : extraction non supportée en V1. Merci de convertir le fichier en .xlsx ou .csv puis de le re-déposer.',
      content: '',
      meta: { unsupported: true, suggestion: 'Convertir en .xlsx ou .csv' },
    };
  }
  if (ext === 'pdf') return extractPdf(buffer, file_name);
  if (ext === 'docx') return extractDocx(buffer, file_name);
  if (ext === 'pptx') return extractPptx(buffer, file_name);

  throw new Error(`Format non supporté : .${ext || '?'}`);
}
