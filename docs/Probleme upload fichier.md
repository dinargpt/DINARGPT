Le flux fichier DinarGPT ne fonctionne toujours pas correctement.

Je veux que tu arrêtes les petites corrections isolées et que tu fasses un diagnostic complet du workflow fichier de bout en bout.

Problème actuel :
- Quand j’upload un fichier, il n’apparaît pas toujours clairement dans la conversation.
- Je ne vois pas toujours de carte fichier analysé.
- DinarGPT répond parfois comme s’il n’avait pas vraiment lu le fichier.
- Les boutons Word / PDF apparaissent sous la réponse, mais cliquer dessus ne génère pas réellement de fichier téléchargeable.
- Le flux PDF → Word ne marche toujours pas correctement en production.

Objectif :
Corriger le workflow complet :
Upload fichier → extraction → affichage carte fichier → injection dans le chat → génération Word/PDF/Excel/PPT → téléchargement réel.

Important :
- Ne touche pas au paiement.
- Ne touche pas à Supabase sauf auth existante.
- Ne touche pas à l’authentification.
- Ne casse pas Mode Auto.
- Ne casse pas le sélecteur modèle.
- Ne casse pas la composer bar.
- Ne casse pas Artifacts.
- Ne refais pas le design complet.
- Corrige uniquement le flux fichier.

ÉTAPE 1 — Vérifier l’upload

Quand je clique sur “Ajouter des fichiers” et que je sélectionne un PDF, Word, Excel ou PowerPoint :

- le fichier doit apparaître immédiatement dans l’interface sous forme de carte ;
- la carte doit afficher :
  - nom du fichier ;
  - type ;
  - taille ;
  - statut : “Analyse en cours...”.

Ajoute un log front :
console.log("[file] selected", file.name, file.type, file.size)

ÉTAPE 2 — Vérifier l’extraction

Après upload, le front doit appeler réellement :

/api/files/extract

Vérifie :
- que la route est appelée ;
- que le fichier est bien envoyé ;
- que le statut HTTP est 200 ;
- que le texte extrait revient bien au front ;
- que le nombre de caractères extraits est supérieur à 0.

Ajoute logs :
console.log("[file] extract start")
console.log("[file] extract success", charsCount)
console.log("[file] extract error", error)

Si extraction échoue :
afficher clairement à l’utilisateur :
“Impossible d’analyser ce fichier. Essayez un autre format ou un fichier non scanné.”

ÉTAPE 3 — Afficher le résumé du fichier

Après extraction réussie, afficher une carte ou un message :

“Fichier analysé avec succès.”

Pour PDF :
- nombre de caractères extraits ;
- éventuellement nombre de pages si disponible ;
- aperçu court du contenu.

Pour Excel :
- feuilles détectées ;
- colonnes ;
- nombre de lignes.

Pour Word :
- nombre de caractères ;
- titres détectés si possible.

Pour PowerPoint :
- nombre de slides ;
- titres détectés.

Important :
Cette étape doit être visible pour l’utilisateur. Il doit comprendre que DinarGPT a bien lu le fichier.

ÉTAPE 4 — Stocker le contenu extrait

Le contenu extrait doit être stocké côté front dans l’état de conversation, par exemple :

currentAttachment = {
  name,
  type,
  extractedText,
  metadata
}

Quand l’utilisateur envoie un message après upload, le contenu extrait doit être inclus dans le message envoyé à /api/chat.

Exemple :
Utilisateur :
“Transforme ce PDF en Word professionnel.”

Le backend doit recevoir :
- la consigne utilisateur ;
- le nom du fichier ;
- le type du fichier ;
- le texte extrait du fichier.

Si extractedText est vide, ne pas envoyer une demande normale à l’IA. Afficher une erreur.

ÉTAPE 5 — Vérifier /api/chat

Dans /api/chat, vérifie que le contenu extrait est bien injecté dans le prompt envoyé à AIMLAPI.

Ajoute log serveur sécurisé :
console.log("[chat] has attachment", true/false)
console.log("[chat] attachment chars", extractedText.length)
console.log("[chat] requested output", outputType)

Ne jamais logger AIMLAPI_KEY.
Ne jamais logger SUPABASE_SERVICE_ROLE_KEY.

ÉTAPE 6 — Boutons Word / PDF / Excel / PowerPoint

Les boutons sous la réponse ne doivent pas être décoratifs.

Quand l’utilisateur clique sur Word :
- appeler réellement /api/docgen ;
- format = docx ;
- envoyer une spec exploitable ;
- recevoir un blob ou base64 ;
- créer un lien de téléchargement ;
- afficher une carte :
  “Document Word généré — Télécharger”.

Quand il clique sur PDF :
- appeler /api/docgen ;
- format = pdf ;
- même logique.

Quand il clique sur Excel :
- appeler /api/excel ou la route existante ;
- générer un .xlsx téléchargeable.

Quand il clique sur PowerPoint :
- appeler /api/docgen ;
- format = pptx.

Ajoute logs front :
console.log("[docgen] button clicked", format)
console.log("[docgen] request sent")
console.log("[docgen] response status", res.status)
console.log("[docgen] download ready", filename)

ÉTAPE 7 — Corriger les boutons actuels

Dans l’image actuelle, les boutons Word et PDF apparaissent, mais cliquer dessus ne fait rien.

Trouve la cause exacte :
- event listener absent ?
- mauvais data-format ?
- fonction non appelée ?
- route incorrecte ?
- erreur silencieuse ?
- blob non traité ?
- spec JSON manquante ?
- bouton généré dynamiquement sans listener ?

Corrige ce point précisément.

ÉTAPE 8 — Ne pas dépendre seulement de la réponse IA

Si l’IA répond avec du texte mais sans JSON structuré, le bouton Word/PDF doit quand même pouvoir générer un document simple à partir de :
- la réponse assistant ;
- le contenu extrait du fichier ;
- la demande utilisateur.

Donc prévoir un fallback :
generateDocFromAssistantText(format, assistantText, attachmentText, userRequest)

ÉTAPE 9 — Test obligatoire en local puis production

Test local :
1. Upload PDF
2. Vérifier carte fichier
3. Vérifier extraction chars > 0
4. Demander : “Transforme ce PDF en Word professionnel”
5. Cliquer Word
6. Vérifier téléchargement .docx
7. Ouvrir le .docx

Test production :
Même test sur www.dinargpt.com avec GPT.

ÉTAPE 10 — Résultat attendu

À la fin, je veux un rapport clair :

1. Où le flux cassait exactement.
2. Est-ce que /api/files/extract était appelé ?
3. Est-ce que le texte extrait arrivait au front ?
4. Est-ce que ce texte était envoyé à /api/chat ?
5. Pourquoi les boutons Word/PDF ne faisaient rien ?
6. Quelles fonctions ont été corrigées ?
7. Quels fichiers ont été modifiés ?
8. Test PDF → Word réussi ou non.
9. Lien ou nom du fichier téléchargé généré.

Priorité absolue : ne me dis pas seulement que le moteur docgen fonctionne. Je veux prouver que le flux utilisateur complet fonctionne depuis l’upload jusqu’au téléchargement.