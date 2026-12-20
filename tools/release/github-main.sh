#!/usr/bin/env bash
# Publishes the source archive (the paths of .release-exclude already removed, checked by check.sh)
# as the branch main of the public repository. Each export is one commit whose parent is the
# previous export (the current main, else the newest v* tag): a clean, linear history that never
# holds the Forgejo history. Nothing is force-pushed. Prints the path of the export repository,
# whose HEAD is the commit now on main.
#
#   tools/release/github-main.sh <title> <stardashboard-…-src.zip> <workdir>
#       env GITHUB_REPO (owner/name), GH_RELEASE_TOKEN
#       env PUBLIC_URL overrides the remote (tests use a local bare repository)
#
# The token goes through a credential helper, never on the command line, never printed.
set -euo pipefail

title="${1:?usage: $0 <title> <src.zip> <workdir>}"
zip="${2:?usage: $0 <title> <src.zip> <workdir>}"
work="${3:?usage: $0 <title> <src.zip> <workdir>}"
url="${PUBLIC_URL:-https://github.com/${GITHUB_REPO:?GITHUB_REPO manquant}.git}"

who=(-c user.name="StarDashboard release" -c user.email="release@stardashboard.invalid")
# shellcheck disable=SC2016 # expanded by git's shell, from the environment
auth=(-c credential.helper= -c credential.helper='!f() { echo username=x-access-token; echo "password=$GH_RELEASE_TOKEN"; }; f')

rm -rf "$work"
mkdir -p "$work/unpacked"
unzip -q "$zip" -d "$work/unpacked"
top="$(find "$work/unpacked" -mindepth 1 -maxdepth 1 -type d)"
mv "$top" "$work/repo"
rm -rf "$work/unpacked"
cd "$work/repo"
git init -q -b main
git config core.autocrlf false

# The parent: main if it exists, else the newest release tag, else none (first export).
parent=""
if [[ -n $(git "${auth[@]}" ls-remote --heads "$url" refs/heads/main) ]]; then
  git "${auth[@]}" fetch -q --depth=1 "$url" refs/heads/main
  parent="$(git rev-parse FETCH_HEAD)"
else
  newest="$(git "${auth[@]}" ls-remote --tags --refs "$url" 'refs/tags/v*' | awk '{print $2}' |
    sed 's|refs/tags/||' | sort -V | tail -n 1)"
  if [[ -n $newest ]]; then
    git "${auth[@]}" fetch -q --depth=1 "$url" "refs/tags/$newest"
    parent="$(git rev-parse 'FETCH_HEAD^{commit}')"
  fi
fi

git add -A
tree="$(git write-tree)"
if [[ -n $parent && $tree == "$(git rev-parse "$parent^{tree}")" ]]; then
  echo "main est déjà à jour, rien à publier" >&2
  git update-ref refs/heads/main "$parent"
else
  if [[ -n $parent ]]; then
    commit="$(git "${who[@]}" commit-tree "$tree" -p "$parent" -m "$title")"
  else
    commit="$(git "${who[@]}" commit-tree "$tree" -m "$title")"
  fi
  git update-ref refs/heads/main "$commit"
  # A plain push: refused if main moved meanwhile, never forced.
  git "${auth[@]}" push -q "$url" refs/heads/main:refs/heads/main
  echo "main publiée : $title" >&2
fi
git reset -q
echo "$work/repo"
