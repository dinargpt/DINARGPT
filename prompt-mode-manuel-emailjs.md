# PROMPT — Mode manuel temporaire : EmailJS + désactivation SlickPay

> À coller dans Claude Code (dossier DinarGPT).

---

## CONTEXTE

Le paiement SlickPay automatique est **bloqué temporairement** : l'activation du TPV SATIM coûte 45 000 DZD et sera faite plus tard. En attendant, on bascule vers un **mode manuel** :

1. L'utilisateur s'inscrit normalement (Supabase Auth, déjà OK).
2. Il choisit un plan.
3. **Au lieu d'appeler SlickPay**, on envoie 2 emails via **EmailJS** :
   - Un email à `contact@dinargpt.com` (Adil) avec les infos du nouvel inscrit.
   - Un email de bienvenue à l'utilisateur.
4. On stocke la demande dans Supabase (table `subscription_requests`).
5. Adil contacte le client manuellement (Edahabia/CIB/BaridiMob), prend le paiement, puis active le compte dans Supabase.

Le code SlickPay actuel doit être **commenté/désactivé** mais **conservé** (on le réactivera une fois le TPV activé).

---

## CONFIGURATION EMAILJS (déjà créée)

```
Service ID         : service_lpb7o6g
Template (notif)   : template_y0zxc3t   → envoyé à contact@dinargpt.com
Template (welcome) : template_bw9cbqz   → envoyé à l'utilisateur
Public Key         : wUnHryR0PvdCfTI60
```

### Variables utilisées dans les 2 templates :
- `{{user_name}}` — nom de l'utilisateur
- `{{user_email}}` — email de l'utilisateur
- `{{plan}}` — "Standard", "Pro", ou "Expert"
- `{{amount}}` — montant en DZD (990, 3100, ou 6000)
- `{{signup_date}}` — date d'inscription (format lisible : "06/06/2026 14:30")

---

## TÂCHES À FAIRE

### 1. Désactiver le tunnel SlickPay (sans le supprimer)

- Dans `subscribe.html` (ou le fichier qui gère le clic « S'abonner ») :
  - Commenter l'appel à `/api/payment/create`.
  - Ajouter à la place : appel à EmailJS + redirection vers une page de confirmation.
- Garder `api/payment/create.js`, `success.js`, `webhook.js`, `lib/slickpay.mjs` **inchangés** (ils restent prêts pour plus tard).

### 2. Intégrer EmailJS côté frontend

Quand l'utilisateur clique « S'abonner » sur un plan :

```javascript
// Charger EmailJS depuis CDN (à ajouter dans le <head> de subscribe.html)
<script src="https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js"></script>

// Initialisation (1 fois au chargement)
emailjs.init({ publicKey: "wUnHryR0PvdCfTI60" });

// Au clic S'abonner :
async function subscribe(plan) {
  const PLANS = {
    standard: { name: "Standard", amount: 990 },
    pro:      { name: "Pro",      amount: 3100 },
    expert:   { name: "Expert",   amount: 6000 },
  };
  const planInfo = PLANS[plan];
  const user = currentUser; // récupéré via Supabase Auth
  const params = {
    user_name:   user.user_metadata?.full_name || user.email.split('@')[0],
    user_email:  user.email,
    plan:        planInfo.name,
    amount:      planInfo.amount,
    signup_date: new Date().toLocaleString('fr-FR'),
  };
  try {
    // 1. Email de notification à Adil
    await emailjs.send("service_lpb7o6g", "template_y0zxc3t", params);
    // 2. Email de bienvenue à l'utilisateur
    await emailjs.send("service_lpb7o6g", "template_bw9cbqz", params);
    // 3. Sauvegarder la demande dans Supabase (cf. tâche 3)
    await saveSubscriptionRequest(params);
    // 4. Rediriger vers la page de confirmation
    window.location = "/subscription-pending.html";
  } catch (err) {
    alert("Erreur lors de l'envoi : " + err.message);
  }
}
```

### 3. Créer la table `subscription_requests` dans Supabase

Génère le SQL à exécuter dans Supabase :

```sql
create table if not exists public.subscription_requests (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users(id) on delete set null,
  user_email   text not null,
  user_name    text,
  plan         text not null,
  amount       integer not null,
  status       text not null default 'pending', -- 'pending', 'contacted', 'paid', 'activated'
  notes        text,
  created_at   timestamptz not null default now(),
  contacted_at timestamptz,
  activated_at timestamptz
);

create index if not exists subscription_requests_user_id_idx 
  on public.subscription_requests (user_id);
create index if not exists subscription_requests_status_idx 
  on public.subscription_requests (status);

alter table public.subscription_requests enable row level security;
-- Pas de policy : seul le service_role peut lire/écrire (sécurité)
```

Crée aussi une route API `/api/subscription/request` qui sauvegarde la demande côté serveur (avec la clé service_role), appelée par `saveSubscriptionRequest()` du frontend.

### 4. Créer une page de confirmation `subscription-pending.html`

Page simple qui affiche :

```html
<h1>✅ Demande reçue !</h1>
<p>Merci ! Nous avons bien reçu ta demande d'abonnement.</p>
<p>📧 Tu vas recevoir un email de confirmation dans quelques instants.</p>
<p>📞 Notre équipe te contactera dans les 24h pour finaliser ton paiement (Edahabia / CIB / BaridiMob), puis activer ton accès au chat.</p>
<a href="/">Retour à l'accueil</a>
```

(Garder le style de l'identité DinarGPT — propre, cohérent.)

### 5. (Optionnel) Page admin simple

Si possible et rapide : créer `/admin/requests.html` (protégée par un mot de passe simple en variable d'env, genre `ADMIN_PASSWORD`) qui liste les `subscription_requests` triées par date, avec un bouton « Marquer comme activé » par ligne. Ça simplifiera la gestion manuelle d'Adil.

---

## SÉCURITÉ

- La **Public Key EmailJS** peut être côté client (c'est public par design, c'est OK).
- Le `service_role` Supabase reste **uniquement côté serveur** (pour la route `/api/subscription/request`).
- Aucune clé sensible exposée.

---

## CRITÈRES DE VALIDATION (à tester en fin)

1. ✅ Le bouton « S'abonner » sur un plan déclenche l'envoi de 2 emails.
2. ✅ L'utilisateur reçoit le mail de bienvenue.
3. ✅ Adil reçoit le mail de notification sur `contact@dinargpt.com`.
4. ✅ La demande est bien enregistrée dans `subscription_requests` (Supabase).
5. ✅ L'utilisateur est redirigé vers `/subscription-pending.html`.
6. ✅ Le code SlickPay est désactivé mais conservé (commenté, pas supprimé).
7. ✅ Aucune clé sensible exposée côté client.

---

## MÉTHODE DE TRAVAIL

1. **Explorer** d'abord les fichiers actuels (`subscribe.html`, routes `/api/payment/*`).
2. **Résumer** ce qui sera modifié avant de coder.
3. **Coder** par étapes, tester chacune.
4. **Donner le SQL** à Adil pour qu'il l'exécute dans Supabase.
5. **Commiter + pusher** une fois validé.

