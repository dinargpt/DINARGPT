Je veux ajouter un Mode Auto intelligent dans DinarGPT, activé par défaut.

Objectif :
Réduire la consommation API/tokens tout en gardant une bonne qualité de réponse.

Principe UX :
- Le Mode Auto doit être activé par défaut pour tous les utilisateurs.
- Ajouter un petit toggle visible dans l’interface : “Mode Auto”.
- Quand il est activé, DinarGPT choisit automatiquement le modèle le plus adapté selon la demande.
- Quand il est désactivé, DinarGPT utilise directement le modèle choisi par l’utilisateur : GPT, Claude, Gemini ou DeepSeek.

Important :
- Ne touche pas au paiement.
- Ne touche pas à l’authentification.
- Ne casse pas Supabase.
- Ne casse pas les Artifacts.
- Ne casse pas les Smart Follow-up Cards.
- Ne refactorise pas tout le projet.

Comportement attendu :

1. Ajouter un état autoModeEnabled = true par défaut.
Si possible, sauvegarder ce choix en localStorage pour que l’utilisateur garde sa préférence.

2. Ajouter un toggle discret dans l’interface :
“⚡ Mode Auto”
Quand ON : couleur active.
Quand OFF : couleur neutre.

3. Quand l’utilisateur tente de désactiver le Mode Auto, afficher une confirmation :

Titre :
“Désactiver le Mode Auto ?”

Message :
“Le Mode Auto permet à DinarGPT de choisir le modèle le plus adapté à votre demande afin d’optimiser la qualité, la rapidité et votre consommation de crédits.

En le désactivant, vos messages utiliseront directement le modèle sélectionné, ce qui peut consommer plus de crédits.

Voulez-vous vraiment désactiver le Mode Auto ?”

Boutons :
- “Continuer avec Mode Auto”
- “Désactiver quand même”

4. Créer une fonction :
resolveModelForAutoMode(requestedModel, prompt, context)

Elle doit retourner :
{
  resolvedModel: "...",
  taskType: "...",
  reason: "...",
  autoModeUsed: true/false
}

5. Si autoModeEnabled = false :
Retourner directement le modèle demandé par l’utilisateur, sans optimisation.

6. Si autoModeEnabled = true :
Appliquer ces règles :

Tâches simples → DeepSeek V4 :
- rédaction de mail
- réponse client
- relance de paiement
- WhatsApp professionnel
- reformulation
- correction de texte
- traduction simple
- résumé court
- question simple
- explication courte
- idée marketing simple

Tâches code simples → DeepSeek V4 :
- HTML simple
- CSS
- petite fonction JavaScript
- correction simple

Tâches complexes → modèle premium adapté :
- Artifact
- landing page complète
- dashboard
- interface web
- React / Next.js
- Supabase
- API
- paiement
- sécurité
- bug complexe
- architecture backend
=> Claude Sonnet

Documents longs / gros contexte :
=> Gemini ou GPT mini si disponible

Stratégie business complexe / business plan / analyse MBA :
=> GPT 5.5 ou Claude Sonnet

Images :
=> modèle image configuré si disponible

7. Ne jamais utiliser Opus automatiquement pour les tâches simples.

8. Ajouter un log en console en développement :
requestedModel
resolvedModel
taskType
reason
autoModeEnabled

9. Optionnel sous la réponse :
Afficher discrètement :
“⚡ Mode Auto a optimisé cette réponse”
ou
“Modèle optimisé utilisé”
Mais ne pas surcharger l’interface.

10. Préparer la structure pour stocker plus tard :
requested_model
resolved_model
task_type
input_tokens
output_tokens
estimated_cost_usd
Mais ne crée pas de grosse migration Supabase maintenant.

11. Tests à faire :

A. Mode Auto ON + modèle Claude + prompt “Rédige-moi un mail professionnel”
Résultat attendu : DeepSeek V4

B. Mode Auto ON + modèle GPT + prompt “Reformule ce message”
Résultat attendu : DeepSeek V4

C. Mode Auto ON + modèle Claude + prompt “Crée-moi une landing page moderne avec Artifact”
Résultat attendu : Claude Sonnet

D. Mode Auto ON + modèle Claude + prompt “Corrige ce bug Supabase React”
Résultat attendu : Claude Sonnet

E. Mode Auto OFF + modèle Claude + prompt “Rédige-moi un mail”
Résultat attendu : Claude, sans routage DeepSeek

12. À la fin :
Donne-moi un résumé clair :
- fichiers modifiés
- fonction ajoutée
- où modifier les règles
- comment tester le Mode Auto