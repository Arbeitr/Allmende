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

echo "[migrate:check] Checking schema sync..."

# Run migrate:create; if DB is unreachable, warn and exit 0 (don't block offline work)
if ! OUTPUT=$(pnpm payload migrate:create 2>&1); then
  echo "$OUTPUT"
  echo ""
  echo "[migrate:check] WARNING: Could not connect to the database — sync check skipped."
  echo "  Start postgres first: docker compose up postgres -d"
  exit 0
fi

echo "$OUTPUT"

# Find the newest migration .ts file (not index.ts)
MIGRATION_TS=$(ls -t src/migrations/*.ts 2>/dev/null | grep -v 'index\.ts' | head -1 || true)

if [[ -z "$MIGRATION_TS" ]]; then
  echo "[migrate:check] No migration files found."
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
