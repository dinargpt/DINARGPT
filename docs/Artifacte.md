Tu vas développer une fonctionnalité “Artifacts” dans DinarGPT, inspirée de Claude Artifacts.

Objectif principal :
Quand l’utilisateur demande de créer un site web, une landing page, une interface, un dashboard, un tableau HTML, un composant, du SVG ou du contenu structuré affichable, DinarGPT doit ouvrir automatiquement un panneau latéral droit avec un aperçu en direct.

Je veux une V1 propre, réaliste, stable et maintenable. Ne fais pas une usine à gaz.

IMPORTANT :
- Ne modifie pas le système de paiement.
- Ne modifie pas l’authentification.
- Ne modifie pas les règles Supabase existantes sauf si c’est nécessaire pour stocker les artifacts.
- Ne casse pas l’interface actuelle du chat.
- Ne refactorise pas tout le projet.
- Travaille uniquement sur les fichiers nécessaires.
- Ne me demande pas une autorisation pour chaque petit changement.
- Si une décision technique simple est nécessaire, prends la décision la plus propre et continue.
- Tu peux créer les composants nécessaires.
- Tu peux modifier les composants du chat nécessaires.
- Tu peux ajouter les types/interfaces nécessaires.
- Tu peux ajouter les styles nécessaires.
- À la fin, donne-moi seulement un résumé clair de ce qui a été modifié.

Fonctionnalité attendue :

1. Ajouter un panneau latéral droit “Artifact”
- Le chat reste visible au centre.
- Le panneau s’ouvre automatiquement quand une réponse IA contient un artifact.
- Le panneau doit être repliable.
- Le panneau doit être responsive.
- Sur mobile, il peut s’afficher en plein écran ou sous forme de drawer.

2. Le panneau Artifact doit contenir 3 onglets :
- Aperçu
- Code
- Fichiers

3. Onglet Aperçu
- Si l’artifact est du HTML complet, l’afficher dans un iframe sécurisé.
- Utiliser sandbox sur l’iframe.
- Ne pas exécuter de code dangereux.
- L’aperçu doit ressembler à une vraie prévisualisation propre.
- Ajouter un état vide si aucun artifact n’est sélectionné.
- Ajouter un état de chargement si nécessaire.

4. Onglet Code
- Afficher le code source de l’artifact.
- Garder une mise en forme lisible.
- Ajouter un bouton “Copier le code”.
- Ajouter un bouton “Télécharger” si possible pour exporter le fichier principal.
- Le code doit être affiché proprement, pas juste comme un bloc brut mal intégré.

5. Onglet Fichiers
- Lister les fichiers générés.
- Pour la V1, gérer au minimum :
  - index.html
  - style.css si détecté
  - script.js si détecté
- Si l’IA génère un seul HTML complet, créer au moins un fichier virtuel index.html.
- Prévoir une structure extensible pour ajouter plus tard React, ZIP, PDF, Excel, PowerPoint.

6. Détection des artifacts
Créer une logique propre pour détecter si une réponse IA contient :
- HTML complet
- Code HTML dans un bloc ```html
- SVG
- React/JSX simple
- Markdown structuré pouvant être prévisualisé plus tard

Pour la V1, priorité au HTML et SVG.

Quand une réponse contient du HTML ou SVG :
- Extraire le contenu.
- Créer un artifact.
- Ouvrir automatiquement le panneau de droite.
- Afficher l’aperçu.

7. Structure de données
Créer un type Artifact propre, par exemple :
- id
- title
- type : html | svg | react | markdown | file
- content
- files
- createdAt
- messageId si disponible

8. Expérience utilisateur
L’utilisateur doit avoir l’impression que c’est natif, comme Claude Artifacts :
- Le chat ne disparaît pas.
- Le panneau s’ouvre à droite.
- Il peut voir le résultat immédiatement.
- Il peut copier le code.
- Il peut fermer le panneau.
- Il peut revenir à un artifact précédent si possible.

9. Design
Respecter le design actuel de DinarGPT :
- dark mode
- arrondis propres
- style moderne
- couleurs cohérentes avec l’interface existante
- ne pas ajouter une UI qui semble étrangère au projet

10. Sécurité
L’iframe doit être sandboxé.
Ne pas permettre l’accès direct au parent window.
Éviter d’exécuter du JavaScript non nécessaire si possible.
Si le HTML contient du script, le gérer avec prudence.
La V1 peut afficher HTML/CSS, mais il faut éviter les comportements dangereux.

11. Mode Auto futur
Prévoir la structure pour que plus tard, quand l’utilisateur demande :
- “crée une landing page”
- “crée un dashboard”
- “crée une interface”
le backend puisse router vers Claude Sonnet.
Mais pour cette tâche, ne développe pas encore tout le routage modèle.
Concentre-toi sur l’affichage Artifacts.

12. Ne pas faire maintenant
Ne fais pas encore :
- génération PDF
- génération Excel
- génération PowerPoint
- export ZIP avancé
- édition collaborative
- base de données complexe
- système complet de versioning

Tu peux juste prévoir une architecture propre pour les ajouter plus tard.

Méthode de travail :
1. Analyse rapidement l’architecture actuelle du chat.
2. Identifie les fichiers nécessaires.
3. Implémente la V1 Artifacts.
4. Teste que le chat fonctionne toujours.
5. Teste avec une réponse contenant du HTML.
6. Corrige les erreurs TypeScript/build.
7. Donne-moi un résumé final.

Exemple de test à prévoir :

Quand l’IA répond avec :

```html
<!DOCTYPE html>
<html>
<head>
<style>
body { font-family: Arial; background: #111; color: white; }
.card { padding: 40px; border-radius: 20px; background: #222; }
</style>
</head>
<body>
<div class="card">
<h1>Bienvenue sur DinarGPT</h1>
<p>Ceci est un artifact HTML généré automatiquement.</p>
</div>
</body>
</html>