# Brief Claude Code — Génération & modification de fichiers Excel (DinarGPT)

> **Repo :** `dinargpt/DINARGPT` · **Stack :** vanilla HTML/JS, Vercel serverless, Supabase, gateway AI/ML API (endpoint OpenAI/Anthropic-compatible).
> **Scope de CE build :** Excel (`.xlsx`) UNIQUEMENT. Word/PPT/PDF viendront après. Réservé aux offres **Pro** et **Expert**.

---

## 0. Objectif

Permettre à un membre Pro/Expert de :
- **(A) Générer** un fichier Excel à partir d'un prompt, avec un **design pro adapté à son besoin métier** (qualité proche de Claude.ai).
- **(B) Modifier** un fichier `.xlsx` qu'il joint, selon son prompt, **en préservant la mise en forme existante**.

**Exigence non négociable :** le fichier téléchargé par l'utilisateur doit être **strictement identique** aux octets produits par le moteur. Aucune re-conversion côté client.

---

## 1. Architecture

```
Frontend (composer DinarGPT)
   │  prompt + (optionnel) fichier .xlsx uploadé → base64
   ▼
/api/excel  (Vercel serverless)
   │  vérifie tier Pro/Expert + quota
   │  appelle AI/ML API avec l'outil code_execution
   │  ── le modèle écrit du Python (openpyxl), stylise, sauve /tmp/output.xlsx
   │  ── le modèle lit le binaire et renvoie {file_name, file_base64, mime_type}
   ▼
Frontend
   │  affiche une CARTE fichier (icône + nom + taille + bouton Télécharger)
   ▼
Clic Télécharger
   │  décode le base64 → Blob → download   (bytes identiques, AUCUNE transformation)
```

**Moteur principal = `code_execution` + openpyxl.** C'est ce qui donne la qualité « comme Claude ».
**Fallback (à implémenter plus tard, pas dans ce build) =** couche SheetJS avec templates maison, si le sandbox échoue.

---

## 2. Transit du fichier (contrainte AI/ML API)

L'agrégateur expose `code_execution` mais **pas d'endpoint public pour télécharger un fichier via `file_id`**. Donc :
- **Entrée** (fichier à modifier) → on l'injecte en **base64 dans le message** + instruction de le décoder dans `/tmp/input.xlsx`.
- **Sortie** → le modèle **lit `/tmp/output.xlsx` en binaire et renvoie son base64** dans un bloc JSON.

**Garde-fou taille :** refuser l'upload > 3 Mo (avertir l'utilisateur). Au-delà, le base64 gonfle trop le contexte.

> ⚠️ **À VÉRIFIER avant de coder :** le format exact d'activation de `code_execution` via AI/ML API (nom/version de l'outil + header beta éventuel). **Ne pas hardcoder une version devinée.** Réutiliser le format de l'appel `code_execution` déjà testé et confirmé fonctionnel sur `claude-opus-4-8`, ou vérifier la doc AI/ML API / Anthropic à jour. Le squelette ci-dessous laisse ces valeurs en TODO.

---

## 3. Endpoint serverless — `/api/excel.js`

```js
// /api/excel.js
export const config = { maxDuration: 60 }; // code_execution peut être lent

const AIML_URL = process.env.AIML_MESSAGES_URL;   // endpoint Anthropic-compatible de AI/ML API
const MODEL    = "claude-opus-4-8";
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { prompt, fileBase64 = null, fileName = null, memberTier } = req.body || {};

  // --- Gating ---
  if (!["pro", "expert"].includes(memberTier)) {
    return res.status(403).json({ error: "Génération de fichiers réservée aux offres Pro et Expert." });
  }
  if (!prompt || !prompt.trim()) {
    return res.status(400).json({ error: "Prompt manquant." });
  }
  // Garde-fou taille (base64 ≈ 1.37x la taille binaire) ; 3 Mo bin ≈ ~4.1M chars
  if (fileBase64 && fileBase64.length > 4_200_000) {
    return res.status(413).json({ error: "Fichier trop volumineux (max ~3 Mo)." });
  }

  // --- Message utilisateur ---
  const userContent = fileBase64
    ? [
        "L'utilisateur a joint un fichier Excel EXISTANT (base64 plus bas).",
        "1. Décode-le dans /tmp/input.xlsx.",
        "2. Charge-le avec openpyxl (load_workbook).",
        "3. Applique la demande EN PRÉSERVANT la mise en forme existante (formules, couleurs, largeurs, feuilles non concernées).",
        "4. Sauvegarde dans /tmp/output.xlsx.",
        "",
        `DEMANDE: ${prompt}`,
        "",
        `FICHIER (${fileName || "input.xlsx"}), base64:`,
        fileBase64
      ].join("\n")
    : [
        "Crée un NOUVEAU fichier Excel professionnel selon la demande.",
        "Sauvegarde dans /tmp/output.xlsx.",
        "",
        `DEMANDE: ${prompt}`
      ].join("\n");

  const body = {
    model: MODEL,
    max_tokens: 8000,
    system: STYLE_SYSTEM_PROMPT,
    // TODO: format exact de l'outil à confirmer (cf. §2)
    tools: [{ type: "code_execution_TODO_VERSION", name: "code_execution" }],
    messages: [{ role: "user", content: userContent }]
  };

  try {
    const r = await fetch(AIML_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.AIML_API_KEY}`
        // TODO: header beta code_execution si requis par AI/ML API
      },
      body: JSON.stringify(body)
    });
    const data = await r.json();

    // Le modèle renvoie le JSON dans des blocs texte
    const text = (data.content || [])
      .filter(b => b.type === "text")
      .map(b => b.text)
      .join("\n");

    const result = extractFileJson(text);
    if (!result?.file_base64) {
      return res.status(502).json({ error: "Génération échouée.", debug: text?.slice(0, 400) });
    }

    // Validation base64 (intégrité avant renvoi)
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(result.file_base64) || result.file_base64.length % 4 !== 0) {
      return res.status(502).json({ error: "Fichier corrompu (base64 invalide)." });
    }

    // On renvoie TEL QUEL — le frontend ne re-transforme rien
    return res.status(200).json({
      file_name: result.file_name || "dinargpt.xlsx",
      file_base64: result.file_base64,
      mime_type: result.mime_type || XLSX_MIME
    });
  } catch (e) {
    return res.status(500).json({ error: "Erreur serveur.", detail: String(e) });
  }
}

// Extraction robuste du bloc JSON renvoyé par le modèle
function extractFileJson(text) {
  if (!text) return null;
  // 1) tenter un bloc ```json ... ```
  const fenced = text.match(/```json\s*([\s\S]*?)```/i);
  const candidates = [];
  if (fenced) candidates.push(fenced[1]);
  // 2) sinon, dernier objet {...} contenant file_base64
  const braces = text.match(/\{[\s\S]*"file_base64"[\s\S]*\}/);
  if (braces) candidates.push(braces[0]);
  for (const c of candidates) {
    try { const o = JSON.parse(c.trim()); if (o.file_base64) return o; } catch {}
  }
  return null;
}
```

---

## 4. System prompt de STYLE (le cœur de la qualité)

> C'est ~80 % du résultat. Sans ces règles → Excel basique. Avec → proche de Claude.ai.
> À placer dans une constante `STYLE_SYSTEM_PROMPT`. Adapter/itérer après les premiers tests.

```
Tu es le moteur de génération de fichiers Excel de DinarGPT. Tu produis des classeurs
.xlsx PROFESSIONNELS via openpyxl dans le sandbox Python.

RÈGLE D'OR : comprends d'abord l'INTENTION MÉTIER de l'utilisateur (suivi de trésorerie,
facture, planning, liste clients, devis, rapport…) et structure le fichier en conséquence.
N'applique pas un template rigide : adapte les colonnes, feuilles et totaux au besoin réel meme les couleurs.

MISE EN FORME OBLIGATOIRE (sauf demande contraire de l'utilisateur) :
- Police : Calibri 11 partout. Titres de section : 13-14, gras.
- Ligne de TITRE en haut (fusionnée sur toutes les colonnes utilisées) : gras, taille 14,
  centrée, fond sobre.
- Ligne d'EN-TÊTES de colonnes : fond plein couleur foncée, police BLANCHE en gras,
  centrée, hauteur de ligne ~26.
- Largeurs de colonnes AUTO-AJUSTÉES au contenu le plus long (ne jamais laisser du texte coupé).
- Bordures fines gris clair sur toutes les cellules de données.
- Lignes alternées (bandes) en gris très léger pour la lisibilité, si > 5 lignes.
- Montants : format nombre avec séparateur de milliers. Pour la monnaie algérienne,
  format `#,##0 "DA"`. Dates : `DD/MM/YYYY`.
- Ligne de TOTAL (si pertinent) : gras, bordure haute épaisse, fond léger.
- Figer la ligne d'en-têtes (freeze_panes) pour garder la lecture au scroll.
- Nom d'onglet explicite (jamais "Sheet1").
- Aligner : texte à gauche, nombres/dates à droite, en-têtes centrés.

MODIFICATION D'UN FICHIER EXISTANT :
- Charge le fichier fourni, NE RECRÉE PAS tout. Préserve formules, styles, feuilles et
  données non concernées. Ne modifie QUE ce que l'utilisateur demande.

SORTIE — TRÈS IMPORTANT :
- Après avoir sauvegardé /tmp/output.xlsx, lis-le en binaire et encode-le en base64.
- Réponds UNIQUEMENT avec un bloc JSON (rien d'autre, pas de texte autour) :
```json
{"file_name": "nom_pertinent.xlsx", "file_base64": "<base64>", "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
```
- Donne au fichier un nom de fichier pertinent et descriptif en français.
```

---

## 5. Frontend (vanilla JS)

### 5.1 Upload → base64 (cas modification)
```js
function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result.split(",")[1]); // retire le préfixe data:
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
```

### 5.2 Appel de l'endpoint
```js
async function generateExcel({ prompt, file = null, memberTier }) {
  const payload = { prompt, memberTier };
  if (file) { payload.fileBase64 = await fileToBase64(file); payload.fileName = file.name; }
  const res = await fetch("/api/excel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error((await res.json()).error || "Erreur");
  return res.json(); // { file_name, file_base64, mime_type }
}
```

### 5.3 Carte fichier « comme Claude » + téléchargement IDENTIQUE
```js
// Décodage exact : on télécharge précisément ce que le sandbox a produit
function downloadGeneratedFile({ file_base64, file_name, mime_type }) {
  const bin = atob(file_base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const blob = new Blob([bytes], { type: mime_type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = file_name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
}

// Carte affichée dans le fil de discussion (à styler selon le design DinarGPT)
function renderFileCard(result) {
  const sizeKb = Math.round((result.file_base64.length * 3 / 4) / 1024);
  const el = document.createElement("div");
  el.className = "dg-file-card";
  el.innerHTML = `
    <div class="dg-file-icon">XLSX</div>
    <div class="dg-file-meta">
      <div class="dg-file-name">${result.file_name}</div>
      <div class="dg-file-size">${sizeKb} Ko · Feuille Excel</div>
    </div>
    <button class="dg-file-dl">Télécharger</button>`;
  el.querySelector(".dg-file-dl").addEventListener("click", () => downloadGeneratedFile(result));
  return el;
}
```

> **Règle d'intégrité :** le frontend NE charge JAMAIS le base64 dans SheetJS pour « ré-afficher » avant download. Il décode et sauve, point. C'est ce qui garantit un fichier identique.

---

## 6. Gating & quota
- Endpoint accessible uniquement si `memberTier ∈ {pro, expert}` (vérifié côté serveur, pas seulement UI).
- Décrémenter le quota de génération de fichiers via Upstash Redis (même mécanisme que les messages).
- Côté UI : si membre Standard/non connecté → afficher l'invite d'upgrade au lieu du bouton.

---

## 7. Checklist de test
- [ ] Génération simple : « fais-moi un suivi de trésorerie mensuel sur 12 mois » → carte + download → fichier s'ouvre dans Excel, design propre (en-têtes colorés, largeurs ok, format DA).
- [ ] Génération adaptée : « liste de mes 20 clients avec colonnes nom, ville, téléphone, CA » → structure cohérente avec la demande.
- [ ] Modification : uploader un `.xlsx` existant + « ajoute une colonne Total et mets les en-têtes en bleu » → formatage d'origine préservé, seules les modifs demandées appliquées.
- [ ] Intégrité : ouvrir le fichier téléchargé dans Excel ET Google Sheets sans erreur de corruption.
- [ ] Garde-fou : upload > 3 Mo → message d'erreur clair.
- [ ] Gating : membre Standard → pas d'accès, invite upgrade.
- [ ] Échec sandbox → message d'erreur propre (pas de crash UI).

---

## 8. Hors-scope (itérations suivantes)
- Fallback SheetJS avec templates maison (fiabilité si sandbox down).
- Word / PowerPoint / PDF.
- Aperçu visuel du fichier dans le chat (pas juste la carte).
- Historique des fichiers générés (Supabase Storage).
```
