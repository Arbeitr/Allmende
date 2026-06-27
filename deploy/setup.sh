#!/usr/bin/env bash
# deploy/setup.sh — Brand Platform server setup & update script
#
# Usage (first deploy — run as root):
#   bash setup.sh
#
# Usage (update — run as deploy user, script already on server):
#   sudo bash /srv/brand-platform/deploy/setup.sh --update
#
# See deploy/deploy-remote.sh to run this from your local machine in one command.

set -euo pipefail

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
BOLD='\033[1m'
RESET='\033[0m'

info()    { echo -e "${BOLD}[setup]${RESET} $*"; }
success() { echo -e "${GREEN}[setup] ✓ $*${RESET}"; }
warn()    { echo -e "${YELLOW}[setup] ⚠ $*${RESET}"; }
die()     { echo -e "${RED}[setup] ✗ $*${RESET}" >&2; exit 1; }

# ─────────────────────────────────────────────────────────────────────────────
# Mode
# ─────────────────────────────────────────────────────────────────────────────

MODE="setup"
if [[ "${1:-}" == "--update" ]]; then
  MODE="update"
fi

# ─────────────────────────────────────────────────────────────────────────────
# Shared: load .env
# ─────────────────────────────────────────────────────────────────────────────

load_env() {
  local env_file="$1"
  [[ -f "$env_file" ]] || die ".env not found at $env_file"
  # Export all non-comment, non-empty lines
  set -o allexport
  # shellcheck disable=SC1090
  source "$env_file"
  set +o allexport
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: validate required vars
# ─────────────────────────────────────────────────────────────────────────────

validate_required_vars() {
  local missing=()
  local required_vars=(
    DOMAIN
    POSTGRES_PASSWORD
    PAYLOAD_SECRET
    BETTER_AUTH_SECRET
    BETTER_AUTH_URL
    NEXT_PUBLIC_APP_URL
    DATABASE_URI
    GITHUB_REPO_URL
    GITHUB_PAT
  )
  for var in "${required_vars[@]}"; do
    if [[ -z "${!var:-}" ]]; then
      missing+=("$var")
    fi
  done
  if [[ ${#missing[@]} -gt 0 ]]; then
    die "Missing required variables in .env:\n$(printf '  - %s\n' "${missing[@]}")"
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: warn about inactive optional integrations
# ─────────────────────────────────────────────────────────────────────────────

warn_optional_vars() {
  local warnings=()

  if [[ -z "${WORDPRESS_URL:-}" ]] || [[ -z "${WORDPRESS_SSO_SECRET:-}" ]]; then
    warnings+=("WordPress SSO inactive — WORDPRESS_URL and/or WORDPRESS_SSO_SECRET not set")
  fi
  if [[ -z "${YUNOHOST_OIDC_DISCOVERY_URL:-}" ]]; then
    warnings+=("YunoHost/Pocket-ID OIDC inactive — YUNOHOST_OIDC_DISCOVERY_URL not set")
  fi
  if [[ -z "${RESEND_API_KEY:-}" ]]; then
    warnings+=("Email delivery inactive — RESEND_API_KEY not set (emails logged to console)")
  fi

  if [[ ${#warnings[@]} -gt 0 ]]; then
    echo ""
    warn "Optional integrations not configured:"
    for w in "${warnings[@]}"; do
      echo -e "   ${YELLOW}→ $w${RESET}"
    done
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: wait for app health
# ─────────────────────────────────────────────────────────────────────────────

wait_for_health() {
  info "Waiting for app to be healthy..."
  local attempts=0
  local max_attempts=24  # 24 × 5s = 120s
  until curl -sf http://localhost:3000/api/health > /dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [[ $attempts -ge $max_attempts ]]; then
      die "App did not become healthy after 120s. Check: docker compose logs app"
    fi
    echo -n "."
    sleep 5
  done
  echo ""
  success "App is healthy"
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: run migrations (Payload + better-auth)
# ─────────────────────────────────────────────────────────────────────────────

run_migrations() {
  info "Running Payload migrations..."
  docker compose --profile migrate run --rm migrator
  success "Payload migrations complete"

  info "Running better-auth schema migrations..."
  docker compose --profile migrate run --rm migrator \
    sh -c "node_modules/.bin/better-auth migrate"
  success "better-auth migrations complete"
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: configure git to use PAT without storing it in .git/config
# ─────────────────────────────────────────────────────────────────────────────

configure_git_pat() {
  local repo_url="$1"
  local pat="$2"
  # Strip credentials from the remote URL so the PAT is not stored in .git/config
  git -C /srv/brand-platform remote set-url origin "$repo_url"
  # Store the credential substitution in root's gitconfig only (readable by root only)
  git config --global \
    "url.https://x-access-token:${pat}@github.com/.insteadOf" \
    "https://github.com/"
  success "Git PAT configured (not stored in .git/config)"
}

# ─────────────────────────────────────────────────────────────────────────────
# SETUP MODE
# ─────────────────────────────────────────────────────────────────────────────

run_setup() {
  # ── Validate ────────────────────────────────────────────────────────────────
  [[ $EUID -eq 0 ]] || die "setup mode must run as root"
  [[ -f "$PWD/.env" ]]   || die ".env not found in current directory ($PWD). Copy .env.example → .env and fill in values."

  load_env "$PWD/.env"
  validate_required_vars

  info "Starting Brand Platform first-time setup..."
  echo ""

  # ── Phase A: System hardening ────────────────────────────────────────────────

  info "Phase A: System hardening"

  # Packages
  info "Installing system packages..."
  apt-get update -qq
  apt-get install -y -q \
    curl ca-certificates gnupg \
    ufw fail2ban \
    unattended-upgrades apt-listchanges \
    git

  # Docker (official repo)
  if ! command -v docker &>/dev/null; then
    info "Installing Docker..."
    install -m 0755 -d /etc/apt/keyrings
    curl -fsSL https://download.docker.com/linux/ubuntu/gpg \
      -o /etc/apt/keyrings/docker.asc
    chmod a+r /etc/apt/keyrings/docker.asc
    # shellcheck disable=SC1091
    . /etc/os-release
    echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] \
https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
      > /etc/apt/sources.list.d/docker.list
    apt-get update -qq
    apt-get install -y -q \
      docker-ce docker-ce-cli containerd.io \
      docker-buildx-plugin docker-compose-plugin
    systemctl enable --now docker
    success "Docker installed"
  else
    success "Docker already installed"
  fi

  # Swap
  if [[ ! -f /swapfile ]]; then
    info "Creating 2 GB swapfile..."
    fallocate -l 2G /swapfile
    chmod 600 /swapfile
    mkswap /swapfile
    swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
    success "Swapfile created"
  else
    success "Swapfile already exists"
  fi

  # deploy user
  if ! id deploy &>/dev/null; then
    info "Creating deploy user..."
    useradd -m -s /bin/bash -G docker deploy
    # Give passwordless sudo
    echo 'deploy ALL=(ALL) NOPASSWD:ALL' > /etc/sudoers.d/deploy
    chmod 440 /etc/sudoers.d/deploy
    # Copy root's SSH authorized_keys so the same key works for deploy user
    mkdir -p /home/deploy/.ssh
    if [[ -f /root/.ssh/authorized_keys ]]; then
      cp /root/.ssh/authorized_keys /home/deploy/.ssh/authorized_keys
      chmod 600 /home/deploy/.ssh/authorized_keys
      chown -R deploy:deploy /home/deploy/.ssh
    else
      warn "No /root/.ssh/authorized_keys found — add your public key to /home/deploy/.ssh/authorized_keys manually"
    fi
    success "deploy user created"
  else
    success "deploy user already exists"
  fi

  # SSH hardening
  info "Hardening SSH..."
  cat > /etc/ssh/sshd_config.d/99-brand-platform.conf <<'EOF'
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
MaxAuthTries 3
AllowTcpForwarding no
X11Forwarding no
AllowAgentForwarding no
AuthorizedKeysFile .ssh/authorized_keys
AllowUsers deploy
EOF
  systemctl restart ssh
  success "SSH hardened (root login disabled, deploy user only)"

  # UFW
  info "Configuring firewall..."
  ufw --force reset
  ufw default deny incoming
  ufw default allow outgoing
  ufw allow 22/tcp
  ufw allow 80/tcp
  ufw allow 443/tcp
  ufw allow 443/udp
  # Note: no 'ufw deny 3000/tcp' — Docker bypasses UFW iptables chains.
  # Port 3000 is bound to 127.0.0.1 in docker-compose.yml instead.
  ufw --force enable
  success "Firewall configured"

  # fail2ban
  info "Configuring fail2ban..."
  cat > /etc/fail2ban/jail.local <<'EOF'
[sshd]
enabled = true
port = ssh
banaction = iptables-multiport
maxretry = 3
bantime = 3600
EOF
  systemctl enable --now fail2ban
  success "fail2ban configured"

  # ── Phase B: App deployment ──────────────────────────────────────────────────

  info "Phase B: App deployment"

  # Clone repo
  if [[ ! -d /srv/brand-platform/.git ]]; then
    info "Cloning repository..."
    git clone \
      "https://x-access-token:${GITHUB_PAT}@${GITHUB_REPO_URL#https://}" \
      /srv/brand-platform
    chown -R deploy:deploy /srv/brand-platform
    success "Repository cloned"
  else
    success "Repository already cloned"
  fi

  # Allow root to run git commands in this directory even though it's owned by deploy
  git config --global --add safe.directory /srv/brand-platform

  # Strip PAT from .git/config (security: git clone embeds credentials in remote URL)
  configure_git_pat "$GITHUB_REPO_URL" "$GITHUB_PAT"

  # Copy .env
  info "Copying .env..."
  cp "$PWD/.env" /srv/brand-platform/.env
  chown deploy:deploy /srv/brand-platform/.env
  chmod 600 /srv/brand-platform/.env
  success ".env copied"

  # Media directory
  if [[ ! -d /srv/brand-platform-media ]]; then
    mkdir -p /srv/brand-platform-media
    chown -R 1001:1001 /srv/brand-platform-media
    success "Media directory created"
  else
    success "Media directory already exists"
  fi

  # Build
  cd /srv/brand-platform
  info "Building app image (this takes ~4 min)..."
  docker compose build
  success "App image built"

  info "Building migrator image..."
  docker compose --profile migrate build migrator
  success "Migrator image built"

  # Start
  info "Starting services..."
  docker compose up -d
  success "Services started"

  wait_for_health
  run_migrations

  # Cleanup — remove sensitive files copied to root home
  info "Cleaning up temporary files from root home..."
  rm -f /root/.env /root/setup.sh
  success "Temporary files removed"

  # ── Done ─────────────────────────────────────────────────────────────────────

  warn_optional_vars

  echo ""
  echo -e "${GREEN}${BOLD}══════════════════════════════════════════════════════${RESET}"
  echo -e "${GREEN}${BOLD}  Brand Platform deployed successfully!${RESET}"
  echo -e "${GREEN}${BOLD}══════════════════════════════════════════════════════${RESET}"
  echo ""
  echo -e "${BOLD}App URL:${RESET}   https://${DOMAIN}"
  echo -e "${BOLD}Admin:${RESET}     https://${DOMAIN}/admin"
  echo ""
  echo -e "${BOLD}Required manual steps:${RESET}"
  echo "  1. Create first Payload CMS admin:"
  echo "     → Visit https://${DOMAIN}/admin (shows 'Create first user' form)"
  echo ""
  echo "  2. Create first frontend (better-auth) user:"
  echo "     → curl -s -X POST https://${DOMAIN}/api/auth/sign-up/email \\"
  echo "          -H 'Content-Type: application/json' \\"
  echo "          -d '{\"email\":\"admin@example.com\",\"password\":\"STRONG_PASS\",\"name\":\"Admin\"}'"
  echo "     → Then mark email verified and set admin role:"
  echo "        cd /srv/brand-platform && docker compose exec postgres \\"
  echo "          psql -U payload -d brand_platform -c \\"
  echo "          \"UPDATE \\\"user\\\" SET \\\"emailVerified\\\"=true,role='admin' WHERE email='admin@example.com';\""
  echo ""
  echo -e "${YELLOW}${BOLD}  ⚠ Cloudflare users: DNS must be DNS-only (gray cloud) during TLS"
  echo -e "    acquisition. Switch to proxied (orange cloud) AFTER the cert is issued.${RESET}"
  echo -e "${YELLOW}    Check cert: cd /srv/brand-platform && docker compose logs caddy | grep obtained${RESET}"
  echo ""
  echo -e "${BOLD}Future updates:${RESET}"
  echo "  bash deploy/deploy-remote.sh deploy@$(hostname -I | awk '{print $1}') --update"
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# UPDATE MODE
# ─────────────────────────────────────────────────────────────────────────────

run_update() {
  # update mode: setup.sh is already on server at /srv/brand-platform/deploy/setup.sh
  # deploy-remote.sh always scps the latest version before running, so the file
  # on disk is already the new version before bash executes any of these steps.

  [[ -d /srv/brand-platform ]] || die "/srv/brand-platform not found. Run setup mode first."

  load_env /srv/brand-platform/.env
  validate_required_vars

  info "Starting Brand Platform update..."

  cd /srv/brand-platform

  # Backup database before migrations (skip if postgres is not running)
  info "Backing up database before update..."
  BACKUP_FILE="/srv/backup-pre-update-$(date +%Y%m%d-%H%M).sql"
  if docker compose ps postgres 2>/dev/null | grep -q "running"; then
    docker compose exec -T postgres \
      pg_dump -U payload brand_platform > "$BACKUP_FILE"
    success "Database backed up to $BACKUP_FILE"
  else
    warn "Postgres not running — skipping pre-update backup"
  fi

  # Pull latest code (PAT is in root gitconfig insteadOf rule)
  info "Pulling latest code (branch: ${GIT_BRANCH:-main})..."
  git fetch origin
  git reset --hard "origin/${GIT_BRANCH:-main}"
  success "Code updated"

  # Rebuild — build BEFORE stopping the running service so a failed build
  # doesn't leave the site down. Only bring down once the new image is ready.
  info "Rebuilding app image..."
  docker compose build --no-cache
  success "App image rebuilt"

  info "Rebuilding migrator image..."
  docker compose --profile migrate build --no-cache migrator
  success "Migrator image rebuilt"

  # Now it's safe to swap: bring down old containers and start new ones
  info "Swapping to new image..."
  docker compose down
  docker compose up -d
  success "Services started"

  wait_for_health
  run_migrations

  # Prune old images
  info "Pruning unused Docker images..."
  docker image prune -f
  success "Pruned"

  warn_optional_vars

  echo ""
  success "Update complete — https://${DOMAIN}"
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────────────────────────────────────

case "$MODE" in
  setup)  run_setup  ;;
  update) run_update ;;
esac
