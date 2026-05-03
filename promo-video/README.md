# DinarGPT — Vidéo Promo

Vidéo publicitaire de lancement pour **dinargpt.com**, construite avec [Motion Canvas](https://motioncanvas.io/).

## Scènes

| Scène | Durée | Description |
|-------|-------|-------------|
| `intro` | ~5s | Logo animé + tagline |
| `features` | ~6s | 4 cartes de fonctionnalités |
| `cta` | ~7s | Appel à l'action + URL |

## Lancer l'éditeur

```bash
npm install
npm run serve
```

Ouvrez `http://localhost:9000` dans votre navigateur pour prévisualiser et exporter la vidéo.

## Exporter la vidéo

Dans l'éditeur Motion Canvas, cliquez sur **Render** pour exporter en MP4.

## Personnalisation

- Couleurs : modifiez les variables `color` dans `src/scenes/features.tsx`
- Textes : modifiez directement les props `text={}` dans chaque scène
- Durées : ajustez les valeurs en secondes dans les appels `yield*`
