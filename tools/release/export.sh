#!/usr/bin/env bash
# Makes the commit that carries the tag on GitHub: one commit, no parent, holding exactly the
# source archive (the paths of .release-exclude already removed). The Forgejo history is never
# pushed to GitHub. Prints the path of the export repository.
#
#   tools/release/export.sh <tag> <stardashboard-x.y.z-src.zip> <workdir>
set -euo pipefail

tag="${1:?usage: $0 <tag> <src.zip> <workdir>}"
zip="${2:?usage: $0 <tag> <src.zip> <workdir>}"
work="${3:?usage: $0 <tag> <src.zip> <workdir>}"

rm -rf "$work"
mkdir -p "$work/unpacked"
unzip -q "$zip" -d "$work/unpacked"
top="$(find "$work/unpacked" -mindepth 1 -maxdepth 1 -type d)"
mv "$top" "$work/repo"
rm -rf "$work/unpacked"

cd "$work/repo"
git init -q -b release
git -c user.name="StarDashboard release" -c user.email="release@stardashboard.invalid" \
  add -A
git -c user.name="StarDashboard release" -c user.email="release@stardashboard.invalid" \
  commit -q -m "StarDashboard $tag"
git -c user.name="StarDashboard release" -c user.email="release@stardashboard.invalid" \
  tag -a "$tag" -m "StarDashboard $tag"
echo "$work/repo"
