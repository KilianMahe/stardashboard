# web

Interface Svelte 5 + TypeScript + Vite, embarquée dans le pont à la compilation.

- Widgets SVG style MFD, courbes uPlot, thèmes en variables CSS.
- Quatre vues (À pied, Pilote, Équipage / tourelle, Minage) et un éditeur d'écrans.
- Polices sous licence OFL uniquement, aucun contenu de CIG.

## Commandes

Node 26 ou plus et pnpm (version figée dans `package.json`, champ `packageManager`).

```
pnpm install
pnpm check      # svelte-check + TypeScript
pnpm test       # Vitest
pnpm dev        # http://127.0.0.1:5173
pnpm build      # dist/, embarqué ensuite dans le pont
```
