# Captures des écrans par défaut

Chaque vue (À pied, Pilote, Équipage, Opérateur) à 1600×900, 1920×1080 et 2560×1440, en mode
démo. Produites par le test Playwright `web/e2e/layout.spec.ts`, qui échoue si un widget dépasse de
sa case :

```
cd web && pnpm build && cd ../bridge && cargo build -p sd-bridge && cd ../web
CAPTURE_DIR=../docs/captures pnpm e2e
```

Le workflow `e2e.yml` fait de même sur chaque PR vers `main` et chaque nuit (captures en artefact).
