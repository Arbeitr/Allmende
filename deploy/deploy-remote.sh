#!/usr/bin/env bash
# deploy/deploy-remote.sh — One-command deploy/update from your local machine
#
# First deploy (as root):
#   bash deploy/deploy-remote.sh root@<server-ip>
#
# Future updates (as deploy user, after root is locked):
#   bash deploy/deploy-remote.sh deploy@<server-ip> --update
#
# Prerequisites:
#   - .env filled in (copy from .env.example)
#   - DNS A record pointing to <server-ip>
#   - Your SSH public key in the server's authorized_keys

set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
# Argument parsing
# ─────────────────────────────────────────────────────────────────────────────

if [[ $# -lt 1 ]]; then
  echo "Usage:"
  echo "  First deploy:  bash deploy/deploy-remote.sh root@<server-ip>"
  echo "  Update:        bash deploy/deploy-remote.sh deploy@<server-ip> --update"
  exit 1
fi

TARGET="$1"
MODE="${2:-}"  # "--update" or empty

# ─────────────────────────────────────────────────────────────────────────────
# Validate local prerequisites
# ─────────────────────────────────────────────────────────────────────────────

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"

[[ -f "$REPO_ROOT/.env" ]] || {
  echo "Error: .env not found at $REPO_ROOT/.env"
  echo "Copy .env.example → .env and fill in all required values."
  exit 1
}

# ─────────────────────────────────────────────────────────────────────────────
# Transfer files
# Always scp setup.sh — ensures the server runs the current version, and
# avoids the bash-reads-updating-file hazard when git pull changes setup.sh.
# ─────────────────────────────────────────────────────────────────────────────

echo "[deploy-remote] Copying setup.sh to server..."
scp "$SCRIPT_DIR/setup.sh" "${TARGET}:~/setup.sh"

if [[ "$MODE" != "--update" ]]; then
  # First deploy: also copy .env (server doesn't have it yet)
  echo "[deploy-remote] Copying .env to server..."
  scp "$REPO_ROOT/.env" "${TARGET}:~/.env"
fi

# ─────────────────────────────────────────────────────────────────────────────
# Run setup on server
# ─────────────────────────────────────────────────────────────────────────────

if [[ "$MODE" == "--update" ]]; then
  echo "[deploy-remote] Running update on ${TARGET}..."
  # deploy user has sudo NOPASSWD — no password prompt
  # shellcheck disable=SC2029
  ssh "$TARGET" "sudo bash ~/setup.sh --update"
else
  echo "[deploy-remote] Running first-time setup on ${TARGET}..."
  # shellcheck disable=SC2029
  ssh "$TARGET" "bash ~/setup.sh"
fi
