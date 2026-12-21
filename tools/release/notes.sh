#!/usr/bin/env bash
# Release notes of a tag, written to stdout: the message of the annotated tag, the "unofficial and
# independent" notice, the privacy page and the version's section of CHANGELOG.md. Fails, printing
# nothing, when the tag has no message, the CHANGELOG has no section for the version, or the notes
# hold a token pattern or a private host name.
#
#   tools/release/notes.sh v1.0.0 > notes.md
#
# The tag must be in the clone as an annotated tag: in CI, fetch it first
# (git fetch --force origin refs/tags/v1.0.0:refs/tags/v1.0.0).
set -euo pipefail
. "$(dirname "$0")/lib.sh"

tag="${1:?usage: notes.sh <tag>}"
version="${tag#v}"
changelog="${CHANGELOG:-$RELEASE_ROOT/CHANGELOG.md}"
privacy="${PRIVACY_URL:-https://github.com/KilianMahe/stardashboard/blob/main/docs/confidentialite.md}"

fail() { echo "notes.sh : $*" >&2; exit 1; }

[[ $(git cat-file -t "refs/tags/$tag" 2>/dev/null) == tag ]] || fail "$tag n'est pas un tag annoté de ce clone"
message="$(git for-each-ref "refs/tags/$tag" --format='%(contents:body)' | sed -e '/-----BEGIN PGP SIGNATURE-----/,$d')"
[[ -n ${message//[[:space:]]/} ]] || fail "le message du tag $tag est vide"

# The section "## [version] - date" of the CHANGELOG, up to the next "## [".
section="$(awk -v head="## [$version]" '
  index($0, head) == 1 { on = 1; next }
  on && /^## \[/ { exit }
  on { print }
' "$changelog")"
[[ -n ${section//[[:space:]]/} ]] || fail "pas de section [$version] dans $(basename "$changelog")"

notes="$message

Unofficial and independent fan project, not endorsed by Roberts Space Industries or Cloud Imperium Games.

Confidentialité : $privacy

## Changements

$section"

for pattern in "${TOKEN_PATTERNS[@]}"; do
  grep -qE -e "$pattern" <<< "$notes" && fail "les notes contiennent un motif de jeton"
done
for pattern in "${PRIVATE_PATTERNS[@]}"; do
  grep -qiE -e "$pattern" <<< "$notes" && fail "les notes contiennent un nom d'hôte privé"
done
printf '%s\n' "$notes"
