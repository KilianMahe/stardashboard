# tools

Scripts de développement et de CI : génération du catalogue de champs, image Docker de CI,
vérification des nouvelles versions du SDK CIG, empaquetage des releases.

## wait-run.sh

Attend la fin d'un run Forgejo Actions et affiche `run <id> : <état>` (à lancer en arrière-plan) :

```sh
tools/wait-run.sh <run_id> [délai_s]
tools/wait-run.sh --sha <sha> [délai_s]
tools/wait-run.sh --branch <branche> [délai_s]
```

Jeton lu dans `FORGEJO_TOKEN` (jamais affiché), interrogation toutes les 20 s, délai par défaut
1200 s. Codes de sortie : 0 succès, 1 autre état final, 2 délai dépassé, 3 arguments, jeton ou run
manquant. Nécessite `bash`, `curl` et `node`.

## release/

Empaquetage des releases, utilisé par `.forgejo/workflows/release.yml` :

- `archive.sh <version> <sortie> [sd-bridge.exe]` : archive des sources (depuis le commit `HEAD`,
  sans les chemins de `.release-exclude`), zip Windows (pont, README, licences, notices du SDK) et
  `SHA256SUMS`.
- `check.sh <archive.zip>...` : **bloque** la release si une archive contient un chemin exclu ou un
  motif de jeton (la valeur trouvée n'est jamais affichée). `check.test.sh` en est l'auto-test.
- `export.sh <tag> <src.zip> <dossier>` : commit sans parent fait de l'archive des sources ; c'est
  lui seul qui porte le tag sur GitHub, l'historique Forgejo n'y est jamais poussé.
- `publish.sh forgejo|github <tag> <dossier>` : release Forgejo puis GitHub (secrets
  `SD_FORGEJO_TOKEN` et `GH_RELEASE_TOKEN`, transmis hors de la ligne de commande).

Sur une PR qui touche ces fichiers, `release.yml` fait tout sauf la publication (essai à blanc).
