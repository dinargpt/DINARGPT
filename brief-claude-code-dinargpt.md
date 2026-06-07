# Brief Claude Code — Refonte sélecteur modèle DinarGPT

## 1. Contexte (existant, ne pas recasser)

Stack en place :
- Next.js App Router + Supabase + Vercel + AI/ML API
- Clé `AIMLAPI_KEY` en variables d'environnement Vercel
- **Tous les appels AI/ML API passent par les Vercel Serverless Functions**, jamais depuis le navigateur
- Quotas par jour / par utilisateur via Upstash Redis
- Routing intelligent déjà actif : DeepSeek pour chat simple, Claude/GPT pour analyses complexes
- Couche fichiers existante : SheetJS (xlsx) + PptxGenJS (pptx) + jsPDF (pdf) + hybride `code_execution` + base64 sur `claude-opus-4-8` pour cas complexes
- Paiement : SlickPay en attente sandbox + mode manuel EmailJS opérationnel (`service_lpb7o6g`, templates `template_y0zxc3t` notification et `template_bw9cbqz` welcome, public key `wUnHryR0PvdCfTI60`)
- Supabase project `orxbgdqgewyrgmazopll` avec tables `payments`, `members.subscription_end`, `subscription_requests`
- Trois plans actifs : **Standard 990 DZD**, **Pro 3 100 DZD**, **Expert 6 000 DZD**

**Avant toute modif** : commit de sauvegarde « backup avant refonte sélecteur modèle ».

---

## 2. Objectif de cette itération

Refondre le sélecteur de modèle et la barre de chat pour :
1. Présenter DinarGPT comme assistant à part entière (pas comme un faux ChatGPT)
2. Afficher les 4 IA (GPT, Claude, Gemini, DeepSeek) de façon défendable juridiquement
3. Hiérarchiser le choix : marque en haut, variante en bas
4. Ajouter micro, photo, document dans la barre de saisie
5. Garder le pattern search-bar-with-tags pour le mode comparaison (déjà acté hier)

---

## 3. Identité et branding (CRITIQUE — règles strictes)

- Le bot s'appelle **DinarGPT** et se présente comme tel partout
- **Aucun logo tiers** : pas la fleur OpenAI, pas le losange Gemini, pas la baleine DeepSeek, pas leurs polices/couleurs de marque
- **Disclaimer obligatoire** en bas du chat : « DinarGPT est un service indépendant, non affilié à OpenAI, Anthropic ou Google »
- Phrase d'accueil par défaut : « Salut ! Je suis DinarGPT, ton assistant IA. Tu as accès à GPT, Claude, Gemini et DeepSeek — en dinars, sans carte internationale. »
- **Honnêteté des étiquettes** : si un modèle est étiqueté « Claude Opus 4.8 », il DOIT vraiment router vers Claude Opus 4.8 — jamais de remap silencieux vers un modèle moins cher
- Ne promets QUE les capacités réellement implémentées

---

## 4. Sélecteur de modèle à deux niveaux

### 4.1 Niveau 1 — barre IA en haut du chat

Quatre boutons-pilules cliquables : `GPT`, `Claude`, `Gemini`, `DeepSeek`.

Couleurs de marque (contour et pastille) :
- GPT → `#10b981`
- Claude → `#d98a5b`
- Gemini → `#5b9df0`
- DeepSeek → `#7c83ff`

États visuels :
- Inactif : contour transparent, pastille de couleur à gauche du nom, texte gris
- Hover : texte blanc
- Actif : contour 1.5px de la couleur de marque, fond teinté à 13% de la couleur, texte blanc, poids 600

Pas de texte de spécialité dans les pilules (« polyvalent », etc.) — uniquement la pastille + le nom.

### 4.2 Niveau 2 — dropdown près du bouton envoyer

Bouton compact dans la zone de saisie, à gauche du bouton « Envoyer », affichant : pastille de couleur de la marque active + nom complet du modèle courant + chevron.

Au clic, ouverture vers le **haut**, menu listant **uniquement** les modèles de l'IA active. Mapping initial (à confirmer sur docs.aimlapi.com → Model Database) :

| Marque | Variantes | Crédits |
|---|---|---|
| GPT | GPT-5.2 (avancé) / GPT-5.1 (équilibré) / GPT-5 mini (éco) | 7 / 4 / 2 |
| Claude | Opus 4.8 (le plus puissant) / Sonnet 4.6 (équilibré) / Haiku 4.5 (éco) | 8 / 4 / 2 |
| Gemini | 3 Pro (avancé) / 3 Flash (éco) | 5 / 2 |
| DeepSeek | V3.2 (éco) / R1 (raisonnement) | 1 / 2 |

Chaque entrée du menu : label complet + spécialité courte sous le nom + badge crédits + coche verte sur le modèle actif. En-tête du menu : « Modèles {NomMarque} » avec pastille de couleur.

**Synchronisation** : changer d'IA en haut bascule automatiquement le dropdown sur le modèle phare de cette IA.

**Modèle par défaut au chargement** : `GPT-5 mini` (éco) — pour protéger les crédits des nouveaux utilisateurs.

---

## 5. Barre de saisie

Disposition :
- Champ texte sur toute la largeur, placeholder « Écris ton message… »
- En bas à gauche : bouton **photo** (`ti-photo`), bouton **document** (`ti-paperclip`), bouton **micro** (`ti-microphone`)
- En bas à droite : dropdown modèle (4.2) + bouton **envoyer** (`ti-arrow-up`)

Comportements :
- **Photo** : se grise si `model.vision === false` (DeepSeek V3.2 et R1 dans le mapping initial)
- **Document** : toujours actif
- **Pièces jointes** s'affichent au-dessus du champ en chips avec icône + nom + X pour retirer
- **Micro** : Web Speech API en français (`fr-FR`). Clic → état actif (rouge + pulsation), placeholder devient « Parle, je t'écoute… », le texte dicté apparaît en live dans le champ. Re-clic ou fin de dictée → retour à l'état normal. Fallback gracieux si l'API n'est pas dispo (juste toggle visuel)
- **Envoyer** : si dictée active, l'arrêter d'abord, puis envoyer

---

## 6. Mode comparaison (search-bar-with-tags) — décidé hier, à conserver

Le pattern défini dans la session du 6 juin reste en place : barre de recherche dans laquelle l'utilisateur tape un nom de modèle, suggestions filtrées en temps réel, clic pour ajouter en chip avec bouton X.

Réservé aux plans Pro et Expert. Plafonds à appliquer côté serveur :
- **Pro** : max 3 IA simultanées dans la comparaison
- **Expert** : max 5 IA simultanées

Au moment d'envoyer en mode comparaison : `Promise.all` sur les modèles sélectionnés, débit de la somme des crédits côté Supabase après réception, affichage des réponses en colonnes.

---

## 7. Capacités à exposer

### Images
- AI/ML API natif via `POST /v1/images/generations`
- Modèles à exposer initialement : `flux/schnell` (3 cr), `flux-pro` (8 cr), `openai/gpt-image-2` (10 cr)
- Présenter en **mode dédié** (bouton ou onglet « Image »), pas mélangé au sélecteur de chat
- Affichage : image en chat + bouton « Télécharger »

### Fichiers
- Conserver la couche existante (SheetJS / PptxGenJS / jsPDF / hybride `code_execution` + base64)
- Sous chaque réponse de chat suffisamment structurée, exposer des boutons « Télécharger en Excel / PDF / PPTX »
- Pattern à suivre : on demande au modèle un JSON structuré → on construit le fichier côté client → téléchargement

---

## 8. Accès par plan (à valider avec Adil avant lancement)

Proposition de gating :

| Plan | Modèles chat | Multi-IA | Image | Fichiers |
|---|---|---|---|---|
| Standard 990 | DeepSeek V3.2, Gemini 3 Flash, GPT-5 mini, Claude Haiku 4.5 | non | non | basique (xlsx/pdf) |
| Pro 3 100 | + Claude Sonnet 4.6, Gemini 3 Pro, GPT-5.1 | 3 IA max | Flux Schnell | + pptx |
| Expert 6 000 | + Claude Opus 4.8, GPT-5.2, DeepSeek R1 | 5 IA max | tous modèles image | + hybride base64 |

Implémentation : le serverless function qui appelle AI/ML API vérifie le plan de l'utilisateur (lecture `members` Supabase) avant l'appel. Si modèle non autorisé → 403 propre côté UI avec CTA « Upgrade ».

---

## 9. Sécurité (intransigeant)

- `AIMLAPI_KEY` reste en variables d'environnement Vercel — jamais committée, jamais exposée au navigateur
- 100% des appels AI/ML API passent par les Vercel Serverless Functions
- Quotas Upstash vérifiés AVANT chaque appel, débit Supabase APRÈS réponse
- Aucun nouveau secret ne doit apparaître dans le bundle client

---

## 10. Contraintes techniques

- **Mobile-first** : sidebar repliable en hamburger sous 760px, dropdown s'adapte, modes comparaison verticaux en 1 colonne
- Streaming des réponses (déjà actif côté chat) à préserver
- Thème sombre + accent vert DinarGPT existant à respecter
- Tailwind si déjà dans le projet, sinon styled-jsx (Next.js natif)
- Icônes : Tabler Icons (déjà dans le projet ou via CDN webfont)

---

## 11. Référence visuelle

Le rendu cible exact est dans le fichier HTML `dinargpt-4ia-v3.html` (fourni dans la conversation Claude). Le composant React doit reproduire ce rendu fidèlement, transposé en composants Next.js.

---

## 12. Étapes d'exécution (commit séparé à chaque étape, diff à valider)

1. Commit de backup
2. Créer `lib/dinargpt-models.js` avec la config 4 marques + variantes + crédits + flag `vision` + `IMAGE_MODELS`
3. Créer `components/EngineBar.jsx` et `components/ModelDropdown.jsx` + hook partagé `useModelSelection()`
4. Intégrer dans la page de chat : `<EngineBar/>` en haut, `<ModelDropdown/>` dans la barre de saisie
5. Mettre à jour la barre de saisie : ajouter mic (Web Speech API), conserver photo/doc, brancher le grisage selon `model.vision`
6. Mettre à jour la phrase d'accueil et le placeholder
7. Ajouter le disclaimer en footer
8. **Audit complet** : retirer tout logo tiers, toute mention « ChatGPT » comme identité du bot, toute promesse de feature non implémentée
9. Implémenter le gating par plan dans les serverless functions
10. Tester sur mobile + desktop avant push

**Montre-moi un diff AVANT chaque modification, je valide étape par étape. Ne jamais activer `accept edits on` pour cette refonte.**
