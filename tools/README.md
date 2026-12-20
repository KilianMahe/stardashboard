# tools

Scripts de développement et de CI : génération du catalogue de champs, image Docker de CI,
vérification des nouvelles versions du SDK CIG, empaquetage des releases.

## release/

Empaquetage des releases, utilisé par `.forgejo/workflows/release.yml` :

- `archive.sh <version> <sortie> [sd-bridge.exe]` : archive des sources (depuis le commit `HEAD`,
  sans les chemins de `.release-exclude`), zip Windows (pont, README, licences, notices du SDK) et
  `SHA256SUMS`.
- `check.sh <archive.zip>...` : **bloque** la release si une archive contient un chemin exclu ou un
  motif de jeton (la valeur trouvée n'est jamais affichée). `check.test.sh` en est l'auto-test.
- `github-main.sh <titre> <src.zip> <dossier>` : publie l'archive des sources comme branche `main`
  du dépôt public. Chaque publication est un commit dont le parent est la publication précédente
  (historique linéaire, jamais l'historique de développement), sans push forcé.
  `github-main.test.sh` en est l'auto-test, sur un dépôt local.
- `publish.sh forgejo|github <tag> <dossier>` : release Forgejo puis GitHub (secrets
  `SD_FORGEJO_TOKEN` et `GH_RELEASE_TOKEN`, transmis hors de la ligne de commande).

Sur une PR qui touche ces fichiers, `release.yml` fait tout sauf la publication (essai à blanc).
À chaque release, `main` et le tag sont publiés ensemble ; `github-main.yml` (lancement manuel)
publie l'état actuel de `main` sans release.
