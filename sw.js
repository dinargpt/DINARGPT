// sw.js — Service worker minimal pour rendre DinarGPT installable (PWA).
// Volontairement SANS cache du contenu dynamique : on laisse le navigateur
// gérer normalement les requêtes (app temps réel + API). Un shell léger
// pourra être ajouté plus tard pour l'offline si besoin.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (event) => {
  // Pass-through : ne jamais intercepter les appels API ni le streaming.
  // (On laisse la requête suivre son cours normal.)
  return;
});
