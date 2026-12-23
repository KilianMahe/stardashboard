#!/usr/bin/env bash
# Self-test of check.sh: a clean archive passes; an archive holding an excluded file or a fake
# token is refused. The fake token is assembled at run time so that no pattern sits in the sources.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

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

fake="gh""p_$(printf 'a%.0s' {1..36})"
make_zip clean 'README.md=ok' 'web/src/main.ts=export {}'
make_zip claude 'README.md=ok' 'CLAUDE.md=notes'
# The application's own MCP files (the configuration assistant) are published; a client's .mcp.json never.
make_zip appmcp 'README.md=ok' 'bridge/crates/sd-bridge/src/mcp.rs=// mcp' 'bridge/crates/sd-bridge/src/mcp/data.json={}' 'docs/assistant-mcp.md=Authorization: Bearer <jeton>'
make_zip mcpjson 'README.md=ok' '.mcp.json={}'
make_zip mcpdeep 'README.md=ok' 'web/.mcp.json={}'
make_zip skill 'README.md=ok' '.claude/skills/x/SKILL.md=x'
make_zip token 'README.md=ok' "web/src/config.ts=const t = '$fake'"
make_zip host 'README.md=ok' "docs/a.md=see https://git.NARONER"".fr/x"
make_zip url 'README.md=ok' "docs/a.md=https://user:$(printf 'b%.0s' {1..12})@example.invalid/repo.git"

expect() { # <status> <zip>
  local status=0
  "$here/check.sh" "$work/$2.zip" > "$work/out.txt" 2>&1 || status=$?
  if [[ $status -ne $1 ]]; then
    echo "ÉCHEC : $2 → code $status, attendu $1" >&2
    cat "$work/out.txt" >&2
    exit 1
  fi
  if grep -q "$fake" "$work/out.txt"; then
    echo "ÉCHEC : la valeur du jeton apparaît dans la sortie" >&2
    exit 1
  fi
  echo "ok : $2 → $status"
}

expect 0 clean
expect 1 claude
expect 0 appmcp
expect 1 mcpjson
expect 1 mcpdeep
expect 1 skill
expect 1 token
expect 1 url
expect 1 host
