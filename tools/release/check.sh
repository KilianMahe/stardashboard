#!/usr/bin/env bash
# Checks release archives before publication. Fails (exit 1) when an archive holds a file of
# .release-exclude, text matching a token pattern, or a private host name. Never prints the matching
# text itself.
#
#   tools/release/check.sh <archive.zip>...
set -euo pipefail
. "$(dirname "$0")/lib.sh"

[[ $# -gt 0 ]] || { echo "usage: $0 <archive.zip>..." >&2; exit 2; }

failed=0
for archive in "$@"; do
  work="$(mktemp -d)"
  unzip -q "$archive" -d "$work"
  count=0
  while IFS= read -r -d '' file; do
    rel="${file#"$work"/}"
    # The archive's top folder (stardashboard-x.y.z-src/...) is not part of the repository path.
    inner="${rel#*/}"
    count=$((count + 1))
    if is_excluded "$inner" || is_excluded "$rel"; then
      echo "::error::$(basename "$archive"): fichier exclu : $rel"
      failed=1
    fi
  done < <(find "$work" -mindepth 1 \( -type f -o -type l \) -print0)
  # One pass per pattern over the whole archive; binary files are skipped (-I).
  for pattern in "${TOKEN_PATTERNS[@]}"; do
    while IFS= read -r file; do
      echo "::error::$(basename "$archive"): motif de jeton dans ${file#"$work"/} (valeur non affichée)"
      failed=1
    done < <(grep -rIlE -e "$pattern" "$work" || true)
  done
  for pattern in "${PRIVATE_PATTERNS[@]}"; do
    while IFS= read -r file; do
      echo "::error::$(basename "$archive"): hôte privé nommé dans ${file#"$work"/}"
      failed=1
    done < <(grep -rIliE -e "$pattern" "$work" || true)
  done
  rm -rf "$work"
  echo "$(basename "$archive") : $count fichiers vérifiés"
done

if [[ $failed -ne 0 ]]; then
  echo "Release bloquée : voir les erreurs ci-dessus." >&2
  exit 1
fi
echo "Archives conformes à .release-exclude, aucun motif de jeton ni hôte privé."
