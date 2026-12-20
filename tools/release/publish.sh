#!/usr/bin/env bash
# Publishes a release whose archives (checked by check.sh) are in <dir>.
#
#   tools/release/publish.sh forgejo <tag> <dir>
#       env FORGEJO_API (https://host/api/v1), FORGEJO_REPO (owner/name), FORGEJO_RELEASE_TOKEN
#   tools/release/publish.sh github <tag> <dir>
#       env GITHUB_REPO (owner/name), GH_RELEASE_TOKEN
#       Publishes the filtered sources as the next commit of main (github-main.sh) and tags it;
#       the Forgejo history is never pushed.
#
# Can be run again for the same tag: what is already published is kept and skipped.
#
# Release notes: RELEASE_NOTES file if set, else a default text. Tokens are passed to curl and git
# on stdin or through a credential helper, never on the command line, and never printed.
set -euo pipefail

target="${1:?usage: $0 forgejo|github <tag> <dir>}"
tag="${2:?usage: $0 forgejo|github <tag> <dir>}"
dir="${3:?usage: $0 forgejo|github <tag> <dir>}"
here="$(cd "$(dirname "$0")" && pwd)"
version="${tag#v}"
prerelease=false
[[ $version == *-* ]] && prerelease=true

notes="Projet indépendant et non officiel, ni approuvé ni soutenu par Roberts Space Industries ou Cloud Imperium Games.

Fichiers : \`stardashboard-$version-windows-x64.zip\` (pont et interface), \`stardashboard-$version-src.zip\` (code source), \`SHA256SUMS\`."
[[ -n ${RELEASE_NOTES:-} && -f ${RELEASE_NOTES:-} ]] && notes="$(cat "$RELEASE_NOTES")"$'\n\n'"$notes"

body="$(jq -n --arg tag "$tag" --arg name "StarDashboard $tag" --arg body "$notes" --argjson pre "$prerelease" \
  '{tag_name: $tag, name: $name, body: $body, draft: false, prerelease: $pre}')"

# curl with an Authorization header read from stdin (curl --config -).
api() { # <token> <curl args...>
  local token="$1"
  shift
  printf 'header = "Authorization: token %s"\n' "$token" | curl --fail-with-body -sS --config - "$@"
}

assets=("$dir"/*.zip "$dir/SHA256SUMS")

# Re-runnable: a release already there is reused and its files already sent are skipped; nothing is
# ever deleted or replaced.
# existing <token> <url> [curl args...]: the release JSON, or nothing when there is none.
existing() {
  local token="$1" url="$2"
  shift 2
  api "$token" "$@" "$url" 2>/dev/null | jq -ce 'select(.id != null)' 2>/dev/null || true
}
release_id() { jq -r '.id // empty' <<<"$1"; }
# present <release json> <file name>: whether the release already holds that file.
present() { [[ -n $1 ]] && jq -e --arg n "$2" 'any(.assets[]?; .name == $n)' <<<"$1" >/dev/null; }

case "$target" in
  forgejo)
    : "${FORGEJO_API:?}" "${FORGEJO_REPO:?}" "${FORGEJO_RELEASE_TOKEN:?FORGEJO_RELEASE_TOKEN manquant}"
    release="$(existing "$FORGEJO_RELEASE_TOKEN" "$FORGEJO_API/repos/$FORGEJO_REPO/releases/tags/$tag")"
    if [[ -n $release ]]; then
      id="$(release_id "$release")"
      echo "Forgejo : release $tag déjà présente, réutilisée"
    else
      id="$(api "$FORGEJO_RELEASE_TOKEN" -H 'Content-Type: application/json' -d "$body" \
        "$FORGEJO_API/repos/$FORGEJO_REPO/releases" | jq -r .id)"
    fi
    for asset in "${assets[@]}"; do
      if present "$release" "$(basename "$asset")"; then
        echo "Forgejo : $(basename "$asset") déjà présent"
        continue
      fi
      api "$FORGEJO_RELEASE_TOKEN" -o /dev/null -F "attachment=@$asset" \
        "$FORGEJO_API/repos/$FORGEJO_REPO/releases/$id/assets?name=$(basename "$asset")"
      echo "Forgejo : $(basename "$asset")"
    done
    ;;
  github)
    : "${GITHUB_REPO:?}"
    if [[ -z ${GH_RELEASE_TOKEN:-} ]]; then
      echo "::error::Secret GH_RELEASE_TOKEN absent : release GitHub impossible (la release Forgejo est faite)." >&2
      exit 1
    fi
    credentials='!f() { echo username=x-access-token; echo "password=$GH_RELEASE_TOKEN"; }; f'
    if [[ -n $(git -c credential.helper= -c credential.helper="$credentials" \
      ls-remote --tags "https://github.com/$GITHUB_REPO.git" "refs/tags/$tag") ]]; then
      echo "GitHub : tag $tag déjà présent, main et tag inchangés"
    else
      # The filtered sources become the next commit of main, and the tag points at it.
      repo="$("$here/github-main.sh" "StarDashboard $tag" "$dir/stardashboard-$version-src.zip" \
        "$(mktemp -d)/export")"
      git -C "$repo" -c user.name="StarDashboard release" -c user.email="release@stardashboard.invalid" \
        tag -a "$tag" -m "StarDashboard $tag"
      git -C "$repo" -c credential.helper= -c credential.helper="$credentials" \
        push -q "https://github.com/$GITHUB_REPO.git" "refs/tags/$tag"
      echo "GitHub : main et tag $tag publiés"
    fi
    release="$(existing "$GH_RELEASE_TOKEN" "https://api.github.com/repos/$GITHUB_REPO/releases/tags/$tag" \
      -H 'Accept: application/vnd.github+json')"
    if [[ -n $release ]]; then
      id="$(release_id "$release")"
      echo "GitHub : release $tag déjà présente, réutilisée"
    else
      id="$(api "$GH_RELEASE_TOKEN" -H 'Accept: application/vnd.github+json' -d "$body" \
        "https://api.github.com/repos/$GITHUB_REPO/releases" | jq -r .id)"
    fi
    for asset in "${assets[@]}"; do
      if present "$release" "$(basename "$asset")"; then
        echo "GitHub : $(basename "$asset") déjà présent"
        continue
      fi
      api "$GH_RELEASE_TOKEN" -o /dev/null -H 'Content-Type: application/octet-stream' --data-binary "@$asset" \
        "https://uploads.github.com/repos/$GITHUB_REPO/releases/$id/assets?name=$(basename "$asset")"
      echo "GitHub : $(basename "$asset")"
    done
    ;;
  *)
    echo "cible inconnue : $target" >&2
    exit 2
    ;;
esac
