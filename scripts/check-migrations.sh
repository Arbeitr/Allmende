#!/usr/bin/env bash
# scripts/check-migrations.sh
#
# Checks whether collection/global configs are in sync with Payload migrations.
# If out of sync:  creates the migration file and exits 1 (you must review + commit it).
# If already in sync: cleans up the empty migration file and exits 0.
#
# Requires: local PostgreSQL must be running.
#   docker compose up postgres -d
#
# Usage:
#   pnpm migrate:check
#
# In CI: spin up a postgres service, then run this script. Exit 1 fails the build.

set -uo pipefail

# shellcheck disable=SC2010  # ls -t is needed for newest-first ordering

echo "[migrate:check] Checking schema sync..."

# Snapshot the newest migration file BEFORE running migrate:create so we can
# detect whether a genuinely new file was produced (vs. the existing one).
BEFORE_MIGRATION=$(ls -t src/migrations/*.ts 2>/dev/null | grep -v 'index\.ts' | head -1 || true)

# Run migrate:create; pipe "n" so the interactive "create blank migration?" prompt
# is answered automatically.  If DB is unreachable, warn and exit 0.
if ! OUTPUT=$(echo "n" | pnpm payload migrate:create 2>&1); then
  echo "$OUTPUT"
  echo ""
  if [[ "${CI:-}" == "true" ]]; then
    echo "[migrate:check] ERROR: Could not run migrate:create (database unreachable?) — failing in CI."
    exit 1
  fi
  echo "[migrate:check] WARNING: Could not connect to the database — sync check skipped."
  echo "  Start postgres first: docker compose up postgres -d"
  exit 0
fi

echo "$OUTPUT"

# Find the newest migration .ts file (not index.ts) AFTER migrate:create ran.
MIGRATION_TS=$(ls -t src/migrations/*.ts 2>/dev/null | grep -v 'index\.ts' | head -1 || true)

# If no new file was produced, schema is already in sync.
if [[ -z "$MIGRATION_TS" ]] || [[ "$MIGRATION_TS" == "$BEFORE_MIGRATION" ]]; then
  echo ""
  echo "[migrate:check] ✓ Schema is in sync with migrations."
  exit 0
fi

# A non-empty migration contains actual SQL via db.execute(sql`...`)
if grep -q "db\.execute" "$MIGRATION_TS"; then
  echo ""
  echo "⚠  Schema out of sync — migration created at:"
  echo "   $MIGRATION_TS"
  echo ""
  echo "Review it, then commit src/migrations/ before deploying:"
  echo "   git add src/migrations/ && git commit -m 'fix: add migration for <describe change>'"
  exit 1
else
  # Empty migration — schema is already in sync. Clean up.
  JSON_FILE="${MIGRATION_TS%.ts}.json"
  rm -f "$MIGRATION_TS" "$JSON_FILE"
  # Revert the import line added to index.ts by migrate:create
  git checkout -- src/migrations/index.ts 2>/dev/null || true
  echo ""
  echo "[migrate:check] ✓ Schema is in sync with migrations."
  exit 0
fi
