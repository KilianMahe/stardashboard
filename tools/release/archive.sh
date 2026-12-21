#!/usr/bin/env bash
# Builds the release archives in <out>, from the commit HEAD (never from the working tree):
#   stardashboard-<version>-src.zip          source code, without the paths of .release-exclude
#   stardashboard-<version>-windows-x64.zip  sd-bridge.exe, README, guide, privacy and security pages,
#                                            licences, third-party notices
#                                            (if an exe is given; needs node, cargo, pnpm)
#   SHA256SUMS
#
#   tools/release/archive.sh <version> <out> [sd-bridge.exe]
set -euo pipefail
. "$(dirname "$0")/lib.sh"

version="${1:?usage: $0 <version> <out> [sd-bridge.exe]}"
out="${2:?usage: $0 <version> <out> [sd-bridge.exe]}"
exe="${3:-}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT

# Source: the tracked files of HEAD, minus the exclusions.
src="stardashboard-$version-src"
mkdir -p "$stage/$src"
git -C "$RELEASE_ROOT" archive --format=tar HEAD | tar -x -C "$stage/$src"
removed=0
while IFS= read -r -d '' file; do
  rel="${file#"$stage/$src"/}"
  if is_excluded "$rel"; then
    rm -rf "$file"
    removed=$((removed + 1))
  fi
done < <(find "$stage/$src" -mindepth 1 -depth -print0)
find "$stage/$src" -mindepth 1 -type d -empty -delete
(cd "$stage" && zip -qr -X "$out/$src.zip" "$src")
echo "$src.zip ($removed chemins exclus)"

# Windows: the bridge (web interface embedded) with its notices.
if [[ -n $exe ]]; then
  win="stardashboard-$version-windows-x64"
  sdk="$RELEASE_ROOT/bridge/vendor/starcitizen-sdk"
  mkdir -p "$stage/$win/licences/starcitizen-sdk"
  cp "$exe" "$stage/$win/sd-bridge.exe"
  cp "$RELEASE_ROOT/README.md" "$RELEASE_ROOT/README.fr.md" "$RELEASE_ROOT/SECURITY.md" "$RELEASE_ROOT/SECURITY.fr.md" "$RELEASE_ROOT/LICENSE-MIT" "$RELEASE_ROOT/LICENSE-APACHE" "$stage/$win/"
  # Information before installing, and contacts, as the CIG developer licence asks.
  cp "$RELEASE_ROOT/docs/guide-utilisateur.md" "$stage/$win/GUIDE.md"
  cp "$RELEASE_ROOT/docs/confidentialite.md" "$stage/$win/CONFIDENTIALITE.md"
  cp "$RELEASE_ROOT/docs/privacy.md" "$stage/$win/PRIVACY.md"
  cp "$sdk/LICENSE" "$sdk/NOTICE" "$sdk/MODIFICATIONS.md" "$stage/$win/licences/starcitizen-sdk/"
  # Licences of every crate and web package built into the exe.
  node "$RELEASE_ROOT/tools/release/notices.mjs" "$stage/$win/licences/THIRD-PARTY-NOTICES.md"
  (cd "$stage" && zip -qr -X "$out/$win.zip" "$win")
  echo "$win.zip"
fi

(cd "$out" && sha256sum -- *.zip > SHA256SUMS && cat SHA256SUMS)
