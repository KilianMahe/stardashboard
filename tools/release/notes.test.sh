#!/usr/bin/env bash
# Self-test of notes.sh: an annotated tag with a CHANGELOG section gives the notes; a lightweight tag,
# an empty message, a missing section or a private host name fails.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
git init -q .
git -c user.name=t -c user.email=t@example.invalid commit -q --allow-empty -m init
cat > CHANGELOG.md <<'MD'
# Changelog

## [1.2.0] - 2026-01-02

### Ajouts

- Une chose.

## [1.1.0] - 2026-01-01

- Avant.
MD
tagger=(-c user.name=t -c user.email=t@example.invalid)
git "${tagger[@]}" tag -a v1.2.0 -m 'StarDashboard v1.2.0' -m 'Nouveautés de la version.'
git tag v1.3.0
git "${tagger[@]}" tag -a v1.4.0 -m 'StarDashboard v1.4.0'
git "${tagger[@]}" tag -a v1.1.0 -m 'StarDashboard v1.1.0' -m "Voir https://git.NARONER"".fr/x"

run() { CHANGELOG="$work/CHANGELOG.md" "$here/notes.sh" "$@"; }

notes="$(run v1.2.0)"
for want in 'Nouveautés de la version.' 'Unofficial and independent' 'confidentialite.md' '- Une chose.'; do
  grep -qF -- "$want" <<< "$notes" || { echo "manque : $want"; exit 1; }
done
grep -qF -- '- Avant.' <<< "$notes" && { echo "section suivante incluse"; exit 1; }

for bad in v1.3.0 v1.4.0 v1.1.0 v9.9.9; do
  if run "$bad" > out.txt 2>&1; then echo "accepté à tort : $bad"; exit 1; fi
  [[ ! -s out.txt ]] || grep -q '^notes.sh :' out.txt || { echo "sortie inattendue pour $bad"; exit 1; }
done
echo "notes.test.sh : ok"
