# PROMPT — Migration DinarGPT : OpenRouter → AI/ML API + intégrations

> À coller dans Claude Code (ou ton agent de code) ouvert dans le dossier du projet DinarGPT.
---

## CONTEXTE DU PROJET

DinarGPT (dinargpt.com) est un SaaS algérien d'accès à l'IA (ChatGPT, Claude, Gemini, DeepSeek), payable en Dinars via Chargily Pay (Edahabia / CIB / BaridiMob).

Stack actuelle :
- Site **HTML/JS statique** hébergé sur **Vercel**
- **Supabase** pour l'auth + la base de données
- Passerelle IA actuelle = **OpenRouter** (à remplacer)
- Pages : landing page, `login.html`, `demo.html`, l'app de chat, `agents.html` (assistants spécialisés)

## OBJECTIF

Remplacer la passerelle IA OpenRouter par **AI/ML API**, et intégrer 6 améliorations précises ci-dessous. **NE PAS refondre le site** : garder le design, la landing, le tunnel de paiement et l'auth tels quels.

---

## ⚠️ RÈGLE DE SÉCURITÉ ABSOLUE (avant tout le reste)

- La clé API AI/ML API ne doit **JAMAIS** apparaître côté client (navigateur, code source, dépôt GitHub). C'est exactement l'erreur qui a grillé la clé OpenRouter par le passé.
- **TOUS** les appels IA passent par une **fonction serveur** (Vercel Serverless Function dans `/api`, ou Supabase Edge Function). Le frontend n'appelle jamais `api.aimlapi.com` directement : il appelle ta fonction serveur, qui détient la clé via variable d'environnement (`process.env.AIMLAPI_KEY`).
- **D'abord explorer le repo** et identifier où/comment OpenRouter est appelé aujourd'hui (clé en dur ? appel côté client ?). Lister les endroits à corriger, puis seulement après commencer à modifier.

---

## 1. MIGRATION OPENROUTER → AI/ML API

- Base URL : `https://api.aimlapi.com/v1`
- Endpoint : `POST /chat/completions` (format **compatible OpenAI** → changement minimal : surtout l'URL de base, la clé, et les identifiants de modèle)
- Auth : header `Authorization: Bearer ${AIMLAPI_KEY}`
- Remplacer tous les appels OpenRouter par AI/ML API en gardant la même logique de conversation (`messages: [{ role, content }]`).
- Identifiants de modèles : vérifier les IDs exacts sur https://aimlapi.com/models.
  - Confirmé : `anthropic/claude-opus-4-8`
  - Mapper GPT, Gemini, DeepSeek selon leur ID au format `provider/modele`.

## 2. ROUTAGE INTELLIGENT DES MODÈLES (protection des marges)

But : ne pas cramer les tokens chers. Derrière l'interface, choisir le modèle selon la nature de la demande :
- Chat général / questions simples / traduction courte → **DeepSeek** (coût quasi nul)
- Analyse de document / tâche complexe / code / contexte long → **Claude (`claude-opus-4-8`)** ou **GPT premium**
- Génération d'image → **modèle image** (DALL·E / Flux — vérifier l'ID)

Implémentation : une fonction de classification simple (mots-clés, présence d'un fichier uploadé, type d'action). **Par défaut → DeepSeek.** L'utilisateur ne choisit pas forcément ; le système route intelligemment.

## 3. QUOTA PAR JOUR (Upstash Redis)

- Mettre en place **Upstash Redis** (free tier) pour le rate limiting.
- Compteurs séparés par utilisateur **et par jour** :
  - `messages_premium` (GPT/Claude) → **plafonnés par jour** selon le palier
  - `messages_rapides` (DeepSeek) → illimités ou très haut plafond
  - `images` → quota **mensuel** selon palier
- Clé Redis type : `user:{userId}:premium:{YYYY-MM-DD}`
- Avant chaque appel premium : vérifier le compteur. Si dépassé → réponse claire façon Claude : « Quota premium du jour atteint, réessaie demain ou passe à un palier supérieur ». Option : basculer vers DeepSeek en mode dégradé plutôt que bloquer net.
- Variables d'env : `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

## 4. NOUVELLE TARIFICATION : 3 PALIERS (remplace la matrice par IA)

Remplacer l'ancienne grille (12+ plans par IA) par **3 paliers clairs**. Tout le monde voit les 4 IA ; le palier décide la qualité, le quota et les fonctions.

| Palier | Prix /mois | Modèles | Premium/jour | Rapides | Images/mois | Vidéo | Fichiers |
|---|---|---|---|---|---|---|---|
| **Standard** | **990 DZD** | rapides (DeepSeek, Gemini Flash) | essai limité | illimités | — | — | non |
| **Pro** | **3 100 DZD** | premium (GPT-5, Claude, Gemini Pro) + rapides | ~20 / jour | illimités | 50 | — | oui |
| **Expert** | **6 000 DZD** | tous + Multi-AI | ~100 / jour | illimités | 200 | 10 | oui |

> Chiffres de quota **ajustables**. Le prix Standard (990) est à confirmer.

- Garder le paiement **Chargily (Edahabia / CIB / BaridiMob)** inchangé, simplement relié aux 3 nouveaux paliers.
- Garder la **facture DZD automatique**.

## 5. GÉNÉRATION DE FICHIERS (Excel / Word / PPT / PDF) — Pro & Expert

> Note : le support AI/ML API a confirmé que `code_execution` fonctionne sur `claude-opus-4-8`, MAIS il n'existe pas d'endpoint public pour télécharger un fichier via son `file_id`. Le contournement fiable aujourd'hui = demander au modèle de renvoyer le fichier **encodé en base64** dans la réponse.

Mettre en place une **stratégie hybride à deux voies**, choisie selon le type de demande :

### Voie A — Templates maison (cas standards = ~80 % des usages)
Pour les fichiers récurrents et prévisibles (suivi de trésorerie, facture, CV, rapport simple, planning…) :
1. Le modèle renvoie un **JSON structuré** (schéma strict) avec seulement les **données/contenu**.
2. Le **serveur** rend le fichier via **NOS templates** : **SheetJS** (`xlsx`), **PptxGenJS** (`pptx`), **docx** (Word), **pdf-lib**/**pdfmake** (PDF).
3. **Valider** le JSON (retry si invalide) avant de générer.
- Avantage : design **100 % sous notre contrôle**, résultat toujours propre, pro et cohérent (couleurs, en-têtes, largeurs de colonnes, logo DinarGPT). C'est ça qui garantit une qualité constante.

### Voie B — `code_execution` + base64 (cas complexes / custom)
Pour les demandes créatives ou non standard où un template figé ne suffit pas :
1. Activer l'outil `code_execution`. Le modèle écrit du Python (openpyxl, python-pptx, docx, fpdf) dans le sandbox.
2. **System prompt très précis sur le style** (police, couleurs d'en-tête, largeurs, mise en page pro, logo) — sinon le rendu est basique. C'est le system prompt qui rapproche le résultat de la qualité Claude.ai.
3. Le modèle **lit le fichier en binaire et renvoie son contenu en base64** dans un bloc JSON :
   ```json
   {"file_name": "nom.xlsx", "file_base64": "...", "mime_type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}
   ```
4. Le serveur décode le base64 et renvoie un fichier téléchargeable.

### Règles communes
- **Routeur de génération** : si la demande correspond à un template connu → Voie A ; sinon → Voie B. Voie A en fallback si Voie B échoue (sandbox planté, base64 invalide).
- Renvoyer un **lien de téléchargement** à l'utilisateur.
- **Commencer par Excel en Voie A** (le plus simple et le plus demandé), puis ajouter les templates PDF/Word/PPT, puis brancher la Voie B.

## 6. SÉLECTION DE MODÈLE DANS L'INTERFACE (UX)

- **Modèle par défaut intelligent activé** : l'utilisateur n'a rien à choisir par défaut.
- Garder une **option de choix de modèle**, mais discrète/secondaire (pas un gros menu imposé).
- Conserver l'identité **DinarGPT**. Les marques (GPT, Claude…) restent des arguments marketing, pas l'identité du produit.

---

## À NE PAS TOUCHER

- Le design et la landing page
- Le tunnel de paiement Chargily
- L'auth Supabase et la base de données existante
- Le mécanisme « 100 places » de lancement

## VARIABLES D'ENVIRONNEMENT À CRÉER (sur Vercel)

```
AIMLAPI_KEY=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
```

## CRITÈRES DE VALIDATION (à vérifier en fin de tâche)

1. **Aucune clé API visible côté client** (inspecter le bundle / le réseau du navigateur).
2. Un message de chat passe bien par la fonction serveur → AI/ML API → réponse affichée.
3. Le **changement de modèle** fonctionne (tester `claude-opus-4-8` + un autre).
4. Le **quota par jour bloque** bien après dépassement (tester en réduisant temporairement le quota à 2).
5. La **nouvelle grille à 3 paliers** s'affiche et est reliée au paiement.
6. La **génération d'un Excel de test** fonctionne et se télécharge.

## MÉTHODE DE TRAVAIL

- D'abord **explorer le repo** et résumer l'archi actuelle + les points à changer, **avant** toute modification.
- Travailler **par étapes**, tester après chacune, ne rien casser en prod.
- Mettre **tous les secrets** dans les variables d'environnement.
- Si un identifiant de modèle ou un détail d'API est incertain, le **vérifier sur https://aimlapi.com/models** ou via la doc avant de coder.
