#!/usr/bin/env bash
# Self-test of github-main.sh against a local bare repository: the first export follows the newest
# release tag, an unchanged export publishes nothing, the next one follows main (linear history).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export PUBLIC_URL="$work/public.git" GH_RELEASE_TOKEN=unused
git init -q --bare -b main "$PUBLIC_URL"
who=(-c user.name=test -c user.email=test@example.invalid)

make_zip() { # <name> then files as path=content
  local name="$1" dir="$work/$1"
  shift
  mkdir -p "$dir/stardashboard-test"
  for entry in "$@"; do
    mkdir -p "$(dirname "$dir/stardashboard-test/${entry%%=*}")"
    printf '%s\n' "${entry#*=}" > "$dir/stardashboard-test/${entry%%=*}"
  done
  (cd "$dir" && zip -qr -X "$work/$name.zip" stardashboard-test)
}
fail() { echo "github-main.test.sh : $*" >&2; exit 1; }
main_log() { git --git-dir="$PUBLIC_URL" log --format=%s main; }

# A release tag already published, on a commit without parent.
seed="$work/seed"
git init -q -b release "$seed"
echo v1 > "$seed/README.md"
git -C "$seed" add -A
git -C "$seed" "${who[@]}" commit -q -m "StarDashboard v0.1.0"
git -C "$seed" "${who[@]}" tag -a v0.1.0 -m v0.1.0
git -C "$seed" push -q "$PUBLIC_URL" refs/tags/v0.1.0

make_zip one 'README.md=v2' 'web/src/main.ts=export {}'
"$here/github-main.sh" "export 1" "$work/one.zip" "$work/x1" > /dev/null
[[ $(main_log) == $'export 1\nStarDashboard v0.1.0' ]] || fail "main ne suit pas le tag v0.1.0"

"$here/github-main.sh" "export 2" "$work/one.zip" "$work/x2" > /dev/null 2>&1
[[ $(main_log | wc -l) -eq 2 ]] || fail "un export identique a créé un commit"

make_zip two 'README.md=v3'
"$here/github-main.sh" "export 3" "$work/two.zip" "$work/x3" > /dev/null
[[ $(main_log) == $'export 3\nexport 1\nStarDashboard v0.1.0' ]] || fail "historique non linéaire"
files="$(git --git-dir="$PUBLIC_URL" ls-tree -r --name-only main)"
[[ $files == README.md ]] || fail "un fichier supprimé est resté sur main : $files"
merges="$(git --git-dir="$PUBLIC_URL" rev-list --min-parents=2 main | wc -l)"
[[ $merges -eq 0 ]] || fail "commit de fusion sur main"

echo "github-main.sh : auto-test réussi"
