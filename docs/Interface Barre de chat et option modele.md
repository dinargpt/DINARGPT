Il y a deux problèmes après la refonte de la composer bar.

Problème 1 :
Le menu + affiche trop d’options séparées pour les fichiers :
- Ajouter image
- Ajouter PDF
- Fichier texte
- Excel / Word / PowerPoint

Je veux regrouper tout ça dans une seule option propre :

“Ajouter des fichiers”
Description : Images, PDF, Word, Excel, PowerPoint, texte

Quand l’utilisateur clique dessus, il doit pouvoir sélectionner les types déjà supportés :
- images
- PDF
- Word
- Excel
- PowerPoint
- texte / CSV / JSON / code

Réutilise les inputs et fonctions existants.
Ne supprime pas l’upload Office déjà fait.
Ne casse pas l’extraction /api/files/extract.

Problème 2 :
Le sélecteur de modèles détaillés semble avoir été supprimé ou cassé.

Je veux restaurer le comportement précédent :
Chaque IA doit garder ses propres modèles/tier.

Exemples attendus :
- GPT : GPT mini, GPT 5.1, GPT 5.2 / GPT 5.5 selon la configuration existante
- Claude : Haiku, Sonnet, Opus
- Gemini : Flash, Pro
- DeepSeek : V3, R1

Important :
Ne recrée pas une nouvelle logique de modèles.
Réutilise la logique API et les structures existantes qui étaient déjà en place avant la refonte.
Je ne veux pas perdre les modèles déjà configurés.

Le pill dans la composer bar doit afficher :
Marque + modèle actif

Exemples :
- Claude · Haiku 4.5
- Claude · Sonnet
- Claude · Opus
- GPT · 5 mini
- GPT · 5.1
- Gemini · Flash
- Gemini · Pro
- DeepSeek · V3.2
- DeepSeek · R1

Quand je clique sur le pill modèle :
- je dois pouvoir choisir l’IA ;
- puis choisir son modèle/tier ;
- le choix doit être sauvegardé comme avant ;
- Mode Auto doit continuer à fonctionner.

Rappel important :
Mode Auto peut router en interne pour économiser les coûts.
Mais l’interface doit toujours afficher le modèle choisi par l’utilisateur.

Exemple :
Utilisateur choisit Claude · Sonnet.
Mode Auto ON + mail simple peut router vers DeepSeek en interne.
Mais le pill doit rester Claude · Sonnet.

À corriger précisément :

1. Menu +
- Remplacer les multiples options fichiers par une seule option “Ajouter des fichiers”.
- Garder les autres options utiles :
  - Créer un Artifact uniquement sur Claude
  - Générer Excel
  - Générer Word
  - Générer PDF
  - Générer PowerPoint si disponible
  - Mode Auto intelligent
- Ne pas afficher les options inutiles pour le moteur actif.
- Garder le menu compact avec max-height et scroll interne.

2. Sélecteur modèles
- Restaurer les modèles par IA.
- Vérifier que les fonctions existantes curBrand, curTier, curTierObj, brandByKey, buildDropdown ou équivalent sont toujours utilisées correctement.
- Ne pas supprimer les modèles définis dans config.js ou lib/models.mjs.
- Si la refonte a masqué le dropdown, le reconnecter au nouveau pill.

3. Tests à faire
- GPT : vérifier que les modèles GPT apparaissent.
- Claude : vérifier Haiku / Sonnet / Opus.
- Gemini : vérifier Flash / Pro.
- DeepSeek : vérifier V3 / R1.
- Cliquer sur “Ajouter des fichiers” et vérifier que les uploads existants marchent.
- Tester Mode Auto ON et OFF.
- Tester que le menu + reste compact.

Ne touche pas :
- paiement
- Supabase
- authentification
- /api/files/extract
- /api/chat
- Mode Auto logique interne
- Artifacts
- Smart Follow-up Cards

À la fin, donne-moi :
- la cause du problème ;
- fichiers modifiés ;
- modèles restaurés ;
- nouvelle structure du menu + ;
- comment tester.




Très important concernant le menu + :

Je ne veux PAS afficher les options d’un autre moteur dans le menu actif.

Exemples à éviter :
- Sur Claude, ne pas afficher “Analyse long PDF — Gemini recommandé”.
- Sur Gemini, ne pas afficher “Créer un Artifact — Claude uniquement”.
- Sur DeepSeek, ne pas afficher “Artifact — Claude uniquement”.
- Sur GPT, ne pas afficher des options “Gemini recommandé” ou “Claude uniquement”.

Chaque moteur doit avoir son propre menu propre, court et cohérent.

Règle :
Si une option appartient clairement à un autre moteur, elle ne doit pas apparaître du tout dans le menu actuel.

Ce que je veux :

Claude :
- afficher les options utiles à Claude : Artifact, création interface, fichiers, génération docs, code complexe.
- ne pas afficher “Gemini recommandé”.

GPT :
- afficher les options utiles à GPT : rédaction, business, documents, génération Excel/Word/PDF/PPT.
- ne pas afficher “Claude uniquement” ou “Gemini recommandé”.

Gemini :
- afficher les options utiles à Gemini : documents longs, PDF, fichiers, analyse.
- ne pas afficher “Artifact Claude”.

DeepSeek :
- afficher les options utiles à DeepSeek : fichiers simples, mails, reformulation, traduction, génération simple.
- ne pas afficher les options premium d’autres moteurs.

Les badges “Bientôt” doivent être utilisés uniquement pour des fonctionnalités futures globales, par exemple :
- GitHub
- Connecteurs
- Plugins

Mais même ces options roadmap doivent rester discrètes ou cachées si elles rendent le menu trop long.

Objectif :
Le menu + doit donner l’impression que chaque IA a son propre espace de capacités, pas un catalogue global rempli d’options indisponibles.
Je veux un menu court, intelligent et contextuel, pas un menu qui montre tout avec des badges “non disponible”.