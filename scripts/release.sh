#!/usr/bin/env bash
# scripts/release.sh — decides whether HEAD becomes a release (used by the CI `release` job)
#
# Prints `version`, `previous` and `notes` as key=value lines for $GITHUB_OUTPUT.
# Prints nothing (and exits 0) when there is nothing to release.
#
# Versions are vYYYY.M.N: UTC month without leading zero, N counts releases within the month.
# RELEASE_MONTH=YYYY.M overrides the month (tests).

set -euo pipefail

skip() {
  echo "No release: $*" >&2
  exit 0
}

# `sort -V` orders .9 before .10; other tags (WordPress plugins) are ignored
previous=$(git tag --list 'v*' \
  | { grep -E '^v[0-9]{4}\.([1-9]|1[0-2])\.[0-9]+$' || true; } \
  | sort -V | tail -n1)
month=${RELEASE_MONTH:-$(date -u +%Y.%-m)}
number=0
notes="First numbered release."

if [[ -n "$previous" ]]; then
  # Also true when an old CI run is re-run after a newer release
  if git merge-base --is-ancestor HEAD "$previous"; then
    skip "HEAD is already part of $previous"
  fi

  # Compared against the last release, not the last push, so no change is ever missed.
  # --no-renames: moving code into docs/ still counts as a code change.
  changed=$(git -c core.quotePath=false diff --name-only --no-renames "$previous" HEAD)
  if ! grep -qvE '^(docs/|\.github/ISSUE_TEMPLATE/)|\.md$|^$' <<<"$changed"; then
    skip "only documentation changed since $previous"
  fi

  if [[ "$previous" == "v$month."* ]]; then
    number=$((${previous##*.} + 1))
  fi

  better_auth_version() {
    git show "$1:package.json" | grep -o '"better-auth": *"[^"]*"' || true
  }

  notes=""
  if ! git diff --quiet "$previous" HEAD -- src/migrations \
    || [[ "$(better_auth_version "$previous")" != "$(better_auth_version HEAD)" ]]; then
    notes="⚠ Contains database migrations"
  fi
fi

echo "version=v$month.$number"
echo "previous=$previous"
echo "notes=$notes"
