# Brief Claude Code — Itération 2 : finitions UX du chat

Contexte : la refonte du sélecteur (itération 1) est validée visuellement. Cette itération corrige 6 points d'ergonomie pour que le chat se rapproche des standards ChatGPT/Claude. On travaille sur `app.html` (le chat connecté), branche `claude/refonte-selecteur-modele`.

**Avant toute modif : commit de sauvegarde « backup avant itération 2 UX chat ». Mode edits manuels, diff à valider, pas d'auto-accept.**

---

## 1. État vide centré → bascule en conversation (comme ChatGPT)

Au démarrage d'une discussion (aucun message encore) :
- Le message d'accueil + la barre d'écriture sont **centrés verticalement** au milieu de la zone de chat (état "vide").
- Dès que l'utilisateur envoie son premier message : la barre d'écriture **descend en bas** et se fixe, et la conversation (message user + réponse IA) commence à remplir la zone du haut, qui devient scrollable.
- Comportement identique à ChatGPT : accueil centré → premier envoi → layout conversation classique.

## 2. Élargir la zone de chat (trop serrée actuellement)

L'interface actuelle est trop étroite/comprimée. Reprendre les proportions de Claude.ai / ChatGPT :
- Largeur max du contenu de conversation : ~`48rem` (768px) centré, avec des marges latérales généreuses (pas collé aux bords).
- Plus d'espace vertical entre les messages, padding plus aérien.
- La zone de chat doit respirer : grands espacements haut/bas et gauche/droite, comme une vraie interface ChatGPT, pas un widget serré.

## 3. Barre d'écriture extensible (auto-grow)

La barre de saisie doit grandir automatiquement avec le texte :
- Remplacer l'`<input>` par un `<textarea>` auto-resize.
- Hauteur de départ = 1 ligne ; grandit ligne par ligne au fur et à mesure que l'utilisateur écrit.
- Hauteur max ~6-8 lignes, puis scroll interne.
- Entrée = envoyer ; Shift+Entrée = nouvelle ligne.

## 4. Simplifier l'accueil

- **Retirer** les 4 suggestions prédisposées (« Comment créer une SARL… », « Rédige-moi un CV… », « Traduis… », « Résume… »).
- Garder uniquement un message d'accueil épuré, du type :
  « Bonjour, je suis DinarGPT, ton assistant Multi-IA. »
- Rien d'autre dans l'état vide à part l'accueil + la barre d'écriture centrée.

## 5. Remonter les IA tout en haut, à côté du nom DinarGPT

- Déplacer la barre des 4 IA (GPT / Claude / Gemini / DeepSeek) **dans le header du haut, juste à côté du logo/nom DinarGPT** (au lieu de la ligne séparée en dessous).
- Garder exactement le même principe : clic sur une pastille = sélection de l'IA, contour de couleur de marque, synchronisation avec le dropdown du bas.
- Le header devient : [logo DinarGPT] + [les 4 pastilles IA] à gauche, [bouton Comparer / Nouveau] à droite.

## 6. Logo DinarGPT identique à la landing

- Le logo affiché actuellement dans le chat n'est pas le bon (« inarGPT » avec un D rouge tronqué).
- Réutiliser **exactement** le même logo/markup que celui de la page d'accueil dinargpt.com (déjà présent dans le code de la landing du projet). Reprendre le même HTML/CSS/SVG.

---

## Contraintes
- Ne pas casser : le sélecteur 2 niveaux, le gating par plan, l'honnêteté réseau (forceModel = ID réel), les disclaimers, la jauge "messages restants".
- Mobile-first conservé.
- Thème sombre + accent vert DinarGPT.
- Commit séparé par remarque si possible, diff à valider avant chaque écriture.
