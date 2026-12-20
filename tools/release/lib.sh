# shellcheck shell=bash
# Shared by archive.sh and check.sh: the exclusion list and the token patterns.

RELEASE_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
EXCLUDE_FILE="${EXCLUDE_FILE:-$RELEASE_ROOT/.release-exclude}"

# Patterns of .release-exclude, comments and blank lines removed.
mapfile -t EXCLUDES < <(sed -e 's/#.*//' -e 's/[[:space:]]*$//' "$EXCLUDE_FILE" | grep -v '^$')

# Succeeds when a path (relative to the root of the archive) is excluded.
is_excluded() {
  local path="${1#./}" pattern name part
  for pattern in "${EXCLUDES[@]}"; do
    if [[ $pattern == '**/'* ]]; then
      name="${pattern#'**/'}"
      # Any component of the path, or the file itself.
      local IFS=/
      for part in $path; do
        # shellcheck disable=SC2053
        [[ $part == $name ]] && return 0
      done
    elif [[ $pattern == */ ]]; then
      [[ $path == "$pattern"* || $path == "${pattern%/}" ]] && return 0
    else
      # shellcheck disable=SC2053
      [[ $path == $pattern ]] && return 0
    fi
  done
  return 1
}

# Token and key patterns (extended regular expressions). A match blocks the release.
TOKEN_PATTERNS=(
  'gh[pousr]_[A-Za-z0-9]{36}'
  'github_pat_[A-Za-z0-9_]{40,}'
  'glpat-[A-Za-z0-9_-]{20}'
  'xox[abprs]-[A-Za-z0-9-]{10,}'
  'AKIA[0-9A-Z]{16}'
  '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----'
  '(FORGEJO|GITEA|GITHUB|GH|VIKUNJA|SD_FORGEJO|GH_RELEASE)_TOKEN["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"']?[A-Za-z0-9_.-]{16,}'
  '[Aa]uthorization:[[:space:]]*(token|[Bb]earer)[[:space:]]+[A-Za-z0-9_.-]{16,}'
  'https?://[^/[:space:]:@]+:[^/[:space:]@]{8,}@'
)

# Private hosts of the development (git server, tracker): never named in what is published.
# Matched case-insensitively; a match blocks the publication.
PRIVATE_PATTERNS=(
  'naroner\.fr'
)
