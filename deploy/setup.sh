#!/usr/bin/env bash
# deploy/setup.sh — Brand Platform server setup & update script
#
# Usage (first deploy — run as root):
#   bash setup.sh
#
# Usage (update — ssh into the server, then):
#   sudo bash /srv/brand-platform/deploy/setup.sh --update
#
# Usage (PHP security update on WordPress / YunoHost hosts):
#   sudo bash ~/setup.sh --php
#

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
elif [[ "${1:-}" == "--php" ]]; then
  MODE="php"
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
    DATABASE_URI
    GITHUB_REPO_URL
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
    warnings+=("OIDC SSO inactive — YUNOHOST_OIDC_DISCOVERY_URL not set")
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
  until curl -sf http://localhost:3000/api/health/ready > /dev/null 2>&1; do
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
# Shared: read-only SSH deploy key for the private repo
# ─────────────────────────────────────────────────────────────────────────────

DEPLOY_KEY=/root/.ssh/brand-platform_deploy
DEPLOY_KNOWN_HOSTS=/root/.ssh/brand-platform_known_hosts

# https://github.com/owner/repo(.git) or git@github.com:owner/repo(.git) → git@github.com:owner/repo.git
ssh_repo_url() {
  local path="${1#https://github.com/}"
  path="${path#git@github.com:}"
  echo "git@github.com:${path%.git}.git"
}

deploy_git_ssh_command() {
  echo "ssh -i $DEPLOY_KEY -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$DEPLOY_KNOWN_HOSTS"
}

ensure_deploy_key() {
  install -d -m 700 /root/.ssh

  if [[ ! -f "$DEPLOY_KEY" ]]; then
    info "Generating deploy key..."
    ssh-keygen -q -t ed25519 -N "" -C "brand-platform-deploy@$(hostname)" -f "$DEPLOY_KEY"
    success "Deploy key generated"
  fi
  chmod 600 "$DEPLOY_KEY"

  # Pin GitHub's host key from the (TLS-protected) meta API instead of trusting on first use
  if [[ ! -s "$DEPLOY_KNOWN_HOSTS" ]]; then
    local hostkey
    hostkey="$(curl -fsSL https://api.github.com/meta | grep -o 'ssh-ed25519 [A-Za-z0-9+/=]*' | head -n1)" \
      || die "Could not fetch GitHub SSH host key"
    [[ -n "$hostkey" ]] || die "GitHub SSH host key not found in api.github.com/meta"
    echo "github.com $hostkey" > "$DEPLOY_KNOWN_HOSTS"
    chmod 600 "$DEPLOY_KNOWN_HOSTS"
  fi
}

# Verify read access; if it fails, show the public key and wait (setup) or abort (update)
require_repo_access() {
  local ssh_url="$1"
  local interactive="${2:-false}"
  local repo_path="${ssh_url#git@github.com:}"
  repo_path="${repo_path%.git}"

  until GIT_SSH_COMMAND="$(deploy_git_ssh_command)" git ls-remote "$ssh_url" HEAD >/dev/null 2>&1; do
    echo ""
    warn "Deploy key has no read access to ${repo_path} yet."
    echo "  Add this public key as a read-only Deploy Key:"
    echo "  https://github.com/${repo_path}/settings/keys/new  (leave 'Allow write access' unchecked)"
    echo ""
    cat "${DEPLOY_KEY}.pub"
    echo ""
    [[ "$interactive" == "true" && -t 0 ]] || die "Add the deploy key, then re-run."
    read -r -p "Press Enter once the key is added... "
  done
  success "Repository access verified"
}

# Point the repo at SSH with the deploy key (repo-local config only) and
# remove any legacy PAT credential rule from root's global gitconfig.
configure_git_ssh() {
  local ssh_url="$1"
  git -C /srv/brand-platform remote set-url origin "$ssh_url"
  git -C /srv/brand-platform config core.sshCommand "$(deploy_git_ssh_command)"

  local key
  while read -r key; do
    [[ -n "$key" ]] && git config --global --unset-all "$key" || true
  done < <(git config --global --name-only --get-regexp '^url\..*x-access-token.*\.insteadof$' 2>/dev/null || true)
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: version passed into the image build (the image has no .git)
# ─────────────────────────────────────────────────────────────────────────────

export_build_version() {
  APP_VERSION="$(git describe --tags --match 'v*' 2>/dev/null || echo dev)"
  APP_COMMIT="$(git rev-parse HEAD)"
  export APP_VERSION APP_COMMIT
  info "Version: $APP_VERSION (${APP_COMMIT:0:7})"
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: released images — `main` deploys releases, other branches build from source
# ─────────────────────────────────────────────────────────────────────────────

IMAGE_REPO=ghcr.io/arbeitr/allmende  # as in docker-compose.yml

use_release_images() { [[ "${GIT_BRANCH:-main}" == "main" ]]; }

newest_release() {
  git -C /srv/brand-platform tag --list 'v*' \
    | { grep -E '^v[0-9]{4}\.[0-9]{1,2}\.[0-9]+$' || true; } \
    | sort -V | tail -n1
}

# Checks out the newest release and continues with that release's copy of this script,
# so code, compose file and images match. The re-execution is signalled by
# SETUP_RELEASE, not by an argument: an older script would take that for first-time setup.
switch_to_newest_release() {
  if [[ -n "${SETUP_RELEASE:-}" ]]; then
    export IMAGE_TAG="$SETUP_RELEASE"
    return 0
  fi

  local release
  release="$(newest_release)"
  [[ -n "$release" ]] || die "No release found — set GIT_BRANCH to build a branch from source"

  # Never move code back behind the database
  if git -C /srv/brand-platform merge-base --is-ancestor "$release" HEAD \
    && ! git -C /srv/brand-platform diff --quiet "$release" HEAD -- src/migrations; then
    die "This server has newer database migrations than $release — wait for the next release"
  fi

  # Pull before touching the checkout, so a missing image changes nothing
  info "Pulling images for $release..."
  docker pull -q "$IMAGE_REPO:$release" && docker pull -q "$IMAGE_REPO-migrator:$release" \
    || die "Images for $release not available (still building, or packages not public?) — nothing was deployed"

  git -C /srv/brand-platform reset --hard "$release"
  SETUP_RELEASE="$release" exec bash /srv/brand-platform/deploy/setup.sh "$@"
}

# Same for a branch that is built here: check it out and continue with its copy of this script.
switch_to_branch() {
  [[ -z "${SETUP_BRANCH:-}" ]] || return 0

  git -C /srv/brand-platform reset --hard "origin/${GIT_BRANCH}"
  success "Code updated"
  SETUP_BRANCH="$GIT_BRANCH" exec bash /srv/brand-platform/deploy/setup.sh "$@"
}

# Remembered in .env so that a manual `docker compose up -d` keeps the same images
persist_image_tag() {
  local env_file=/srv/brand-platform/.env
  if grep -q '^IMAGE_TAG=' "$env_file"; then
    sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$IMAGE_TAG/" "$env_file"
  else
    printf '\nIMAGE_TAG=%s\n' "$IMAGE_TAG" >> "$env_file"
  fi
}

# Keeps the new and the previous images; `docker image prune` never removes tagged ones
prune_release_images() {
  local previous="$1" repo tag
  # Nothing new was deployed, so the older release on disk is still the previous one
  [[ "$previous" != "$IMAGE_TAG" ]] || return 0

  for repo in "$IMAGE_REPO" "$IMAGE_REPO-migrator"; do
    for tag in $(docker image ls "$repo" --format '{{.Tag}}'); do
      [[ "$tag" == "$IMAGE_TAG" || "$tag" == "$previous" || "$tag" == "<none>" ]] \
        || docker image rm "$repo:$tag" >/dev/null || true
    done
  done

  # First release after building on this server: drop what those builds left behind
  if [[ -z "$previous" || "$previous" == "local" ]]; then
    docker image rm brand-platform-app brand-platform-migrator >/dev/null 2>&1 || true
    docker builder prune -af
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: resized-media cache (bind-mounted to /app/.cache, safe to rm -rf)
# ─────────────────────────────────────────────────────────────────────────────

ensure_cache_dir() {
  # Without this, Docker creates the bind-mount source root-owned and the app (UID 1001) can't write.
  mkdir -p /srv/brand-platform-cache
  chown 1001:1001 /srv/brand-platform-cache
  success "Cache directory ready"
}

# ─────────────────────────────────────────────────────────────────────────────
# Shared: PHP security upgrades (WordPress / YunoHost hosts)
# ─────────────────────────────────────────────────────────────────────────────

PHP_TARGET_BRANCH="8.4"
# Minimum patched releases for CVE-2026-109618 / CVE-2026-109619
declare -A PHP_FIXED_VERSIONS=(
  [8.2]="8.2.35"
  [8.3]="8.3.36"
  [8.4]="8.4.27"
  [8.5]="8.5.12"
)
WP_NGINX_SITE="/etc/nginx/sites-available/wordpress"

installed_packages() {
  dpkg-query -W -f='${Package} ${Status}\n' "$1" 2>/dev/null \
    | awk '$NF == "installed" { print $1 }' || true
}

installed_fpm_branches() {
  installed_packages 'php*-fpm' | sed -nE 's/^php([0-9]+\.[0-9]+)-fpm$/\1/p' | sort -V
}

ensure_php_repository() {
  local os_id
  os_id=$(. /etc/os-release && echo "$ID")

  if [[ "$os_id" == "ubuntu" ]]; then
    if ! grep -rqs 'ondrej/php' /etc/apt/sources.list.d/; then
      info "Adding ppa:ondrej/php..."
      apt-get install -y -q software-properties-common
      add-apt-repository -y ppa:ondrej/php
      success "ppa:ondrej/php added"
    fi
    cat > /etc/apt/apt.conf.d/52unattended-upgrades-ondrej-php <<'EOF'
Unattended-Upgrade::Allowed-Origins {
  "LP-PPA-ondrej-php:${distro_codename}";
};
EOF
  elif ! grep -rqs 'packages.sury.org' /etc/apt/sources.list.d/; then
    warn "No Sury PHP repository configured — upgrading from distro repositories only"
  fi
}

migrate_wordpress_php_branch() {
  [[ -f "$WP_NGINX_SITE" ]] || return 0

  local current
  current=$(grep -oP 'unix:/run/php/php\K[0-9]+\.[0-9]+(?=-fpm\.sock)' "$WP_NGINX_SITE" | head -1 || true)
  [[ -n "$current" && "$current" != "$PHP_TARGET_BRANCH" ]] || return 0

  info "Migrating WordPress from PHP $current to PHP $PHP_TARGET_BRANCH..."

  local -a new_pkgs=()
  local pkg
  while read -r pkg; do
    [[ -n "$pkg" ]] && new_pkgs+=("php${PHP_TARGET_BRANCH}-${pkg#php"${current}"-}")
  done < <(installed_packages "php${current}-*")
  apt-get install -y -q "${new_pkgs[@]}"

  local custom_files
  custom_files=$(find "/etc/php/$current/fpm/conf.d" "/etc/php/$current/fpm/pool.d" \
    -maxdepth 1 -type f ! -name www.conf 2>/dev/null || true)
  if [[ -n "$custom_files" ]]; then
    warn "Custom PHP $current config found — port it to /etc/php/$PHP_TARGET_BRANCH manually:"
    echo "$custom_files"
  fi

  local backup="${WP_NGINX_SITE}.bak-php${current}"
  cp -a "$WP_NGINX_SITE" "$backup"
  sed -i "s#/run/php/php${current}-fpm\.sock#/run/php/php${PHP_TARGET_BRANCH}-fpm.sock#g" "$WP_NGINX_SITE"

  systemctl enable --now "php${PHP_TARGET_BRANCH}-fpm"
  if ! nginx -t; then
    cp -a "$backup" "$WP_NGINX_SITE"
    die "nginx config test failed — restored PHP $current socket from $backup"
  fi
  systemctl reload nginx

  # Packages are kept so the switch can be reverted by restoring $backup
  systemctl disable --now "php${current}-fpm"
  success "WordPress now runs on PHP $PHP_TARGET_BRANCH (php${current}-fpm disabled)"
}

verify_php_versions() {
  local failed=0 branch pkg_version upstream fixed

  for branch in $(installed_fpm_branches); do
    systemctl is-active --quiet "php${branch}-fpm" || continue

    pkg_version=$(dpkg-query -W -f='${Version}' "php${branch}-fpm")
    upstream=$(grep -oE '^[0-9]+\.[0-9]+\.[0-9]+' <<<"$pkg_version" || true)
    fixed="${PHP_FIXED_VERSIONS[$branch]:-}"

    if [[ -z "$fixed" ]]; then
      if dpkg --compare-versions "$branch" lt 8.2; then
        echo -e "${RED}[setup] ✗ PHP $pkg_version is end-of-life and will not receive a fix${RESET}" >&2
        failed=1
      else
        warn "PHP $pkg_version: no known fixed release for branch $branch — verify manually"
      fi
    elif [[ "$pkg_version" != *sury* ]]; then
      # Distro builds backport fixes without bumping the upstream version
      warn "PHP $pkg_version is a distro build — verify CVE-2026-109618/109619 in the distro security tracker"
    elif dpkg --compare-versions "$upstream" ge "$fixed"; then
      success "PHP $upstream is patched (>= $fixed)"
    else
      echo -e "${RED}[setup] ✗ PHP $upstream is vulnerable — fixed build $fixed not yet in the repository, retry later${RESET}" >&2
      failed=1
    fi
  done

  return "$failed"
}

upgrade_php() {
  local -a branches
  mapfile -t branches < <(installed_fpm_branches)
  if [[ ${#branches[@]} -eq 0 ]]; then
    success "No PHP-FPM installed — nothing to do"
    return 0
  fi

  export DEBIAN_FRONTEND=noninteractive
  ensure_php_repository
  apt-get update -qq

  info "Upgrading installed PHP packages..."
  local -a pkgs
  mapfile -t pkgs < <(installed_packages 'php*')
  apt-get install -y -q --only-upgrade -o Dpkg::Options::=--force-confold "${pkgs[@]}"

  migrate_wordpress_php_branch

  local branch
  for branch in $(installed_fpm_branches); do
    if systemctl is-active --quiet "php${branch}-fpm"; then
      systemctl restart "php${branch}-fpm"
    fi
  done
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

  # Already done if this is the re-execution from the release checkout
  [[ -n "${SETUP_RELEASE:-}" ]] || harden_system

  deploy_app
}

harden_system() {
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
}

deploy_app() {
  # ── Phase B: App deployment ──────────────────────────────────────────────────

  info "Phase B: App deployment"

  # Clone repo
  if [[ ! -d /srv/brand-platform/.git ]]; then
    info "Cloning repository..."
    ensure_deploy_key
    require_repo_access "$(ssh_repo_url "$GITHUB_REPO_URL")" true
    GIT_SSH_COMMAND="$(deploy_git_ssh_command)" git clone \
      "$(ssh_repo_url "$GITHUB_REPO_URL")" /srv/brand-platform
    chown -R deploy:deploy /srv/brand-platform
    success "Repository cloned"
  else
    success "Repository already cloned"
  fi

  # Allow root to run git commands in this directory even though it's owned by deploy
  git config --global --add safe.directory /srv/brand-platform

  ensure_deploy_key
  configure_git_ssh "$(ssh_repo_url "$GITHUB_REPO_URL")"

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

  ensure_cache_dir

  # Images. Switch before `cd`: the re-execution reads .env from $PWD again.
  if use_release_images; then
    git -C /srv/brand-platform fetch --tags --force origin
    switch_to_newest_release
  fi

  cd /srv/brand-platform
  if ! use_release_images; then
    export IMAGE_TAG=local
    export_build_version
    info "Building app image (this takes ~4 min)..."
    docker compose build
    success "App image built"

    info "Building migrator image..."
    docker compose --profile migrate build migrator
    success "Migrator image built"
  fi

  # Start
  info "Starting services..."
  persist_image_tag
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
  echo "  ssh deploy@$(hostname -I | awk '{print $1}') sudo bash /srv/brand-platform/deploy/setup.sh --update"
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# UPDATE MODE
# ─────────────────────────────────────────────────────────────────────────────

run_update() {
  # update mode: setup.sh is already on server at /srv/brand-platform/deploy/setup.sh

  [[ -d /srv/brand-platform ]] || die "/srv/brand-platform not found. Run setup mode first."

  load_env /srv/brand-platform/.env
  validate_required_vars
  local previous_tag="${IMAGE_TAG:-}"

  info "Starting Brand Platform update..."

  cd /srv/brand-platform

  # Fetch over SSH (also migrates servers that still use a PAT)
  ensure_deploy_key
  require_repo_access "$(ssh_repo_url "$GITHUB_REPO_URL")"
  configure_git_ssh "$(ssh_repo_url "$GITHUB_REPO_URL")"
  info "Fetching latest code (branch: ${GIT_BRANCH:-main})..."
  git fetch --tags --force origin
  if use_release_images; then
    switch_to_newest_release --update
  else
    switch_to_branch --update
  fi

  # Backup database before migrations (start postgres if it is stopped)
  info "Backing up database before update..."
  # Names the version that wrote the data; `unknown` if the app is down or unversioned
  local running_version
  running_version=$(docker compose exec -T app printenv APP_VERSION 2>/dev/null \
    | tr -cd 'A-Za-z0-9._-' || true)
  BACKUP_FILE="/srv/backup-pre-update-$(date +%Y%m%d-%H%M)-${running_version:-unknown}.sql.gz"
  postgres_running() {
    [[ -n "$(docker compose ps --status running -q postgres 2>/dev/null)" ]]
  }
  if [[ "${SKIP_BACKUP:-0}" == "1" ]]; then
    warn "SKIP_BACKUP=1 — skipping pre-update backup"
  else
    if ! postgres_running; then
      info "Postgres not running — starting it for the backup..."
      docker compose up -d --wait postgres || true
    fi
    postgres_running || die "Postgres is not running — cannot take pre-update backup (set SKIP_BACKUP=1 to override)"

    BACKUP_TMP="${BACKUP_FILE}.partial"
    if docker compose exec -T postgres \
        pg_dump -U "${POSTGRES_USER:-payload}" "${POSTGRES_DB:-brand_platform}" \
        | gzip > "$BACKUP_TMP" \
      && [[ "${PIPESTATUS[0]}" -eq 0 ]] && gzip -t "$BACKUP_TMP" \
      && [[ "$(gzip -dc "$BACKUP_TMP" | head -c 1 | wc -c)" -gt 0 ]]; then
      mv "$BACKUP_TMP" "$BACKUP_FILE"
      success "Database backed up to $BACKUP_FILE"
    else
      rm -f "$BACKUP_TMP"
      die "Database backup failed — aborting update (set SKIP_BACKUP=1 to override)"
    fi

    # Keep only the newest BACKUP_KEEP pre-update backups
    ls -1t /srv/backup-pre-update-*.sql* 2>/dev/null \
      | tail -n +"$(( ${BACKUP_KEEP:-5} + 1 ))" | xargs -r rm -f --
  fi

  # Releases are already pulled; other branches are built here
  if ! use_release_images; then
    export IMAGE_TAG=local
    export_build_version

    # Rebuild — build BEFORE stopping the running service so a failed build
    # doesn't leave the site down. Only bring down once the new image is ready.
    info "Rebuilding app image..."
    docker compose build
    success "App image rebuilt"

    info "Rebuilding migrator image..."
    docker compose --profile migrate build --no-cache migrator
    success "Migrator image rebuilt"
  fi

  # Preflight: boot the new image once so a bad .env (the app validates it at
  # startup) aborts the update while the old containers are still running.
  info "Validating environment with the new image (up to ~20s)..."
  local preflight="" i
  docker rm -f bp-preflight >/dev/null 2>&1 || true
  docker compose run -d --no-deps --name bp-preflight app node server.js >/dev/null
  for i in $(seq 1 10); do
    sleep 2
    preflight=$(docker logs bp-preflight 2>&1 || true)
    # Validation runs right after "Ready"; a crashed container also ends the wait
    if grep -q "Environment validation failed" <<<"$preflight" \
      || [[ "$(docker inspect -f '{{.State.Running}}' bp-preflight 2>/dev/null)" != "true" ]] \
      || { grep -q "Ready in" <<<"$preflight" && [[ $i -ge 4 ]]; }; then
      break
    fi
  done
  docker rm -f bp-preflight >/dev/null 2>&1 || true
  if grep -q "Environment validation failed" <<<"$preflight"; then
    echo "$preflight" | grep -A10 "Environment validation failed" >&2
    die "Invalid environment in /srv/brand-platform/.env — fix it and re-run the update. Running services were not touched."
  fi
  success "Environment is valid"

  # Migrate before starting the new app so a release that needs the new schema
  # can become healthy. Postgres data lives in a volume and survives the swap.
  ensure_cache_dir
  info "Starting database and running migrations..."
  docker compose up -d --wait postgres
  run_migrations

  info "Swapping to new image..."
  persist_image_tag
  docker compose up -d
  success "Services started"

  wait_for_health

  # Prune old images
  info "Pruning unused Docker images..."
  if use_release_images; then
    prune_release_images "$previous_tag"
  fi
  docker image prune -f
  success "Pruned"

  warn_optional_vars

  echo ""
  success "Update complete ($IMAGE_TAG) — https://${DOMAIN}"
  echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# PHP MODE (WordPress / YunoHost hosts — no Brand Platform install required)
# ─────────────────────────────────────────────────────────────────────────────

run_php_update() {
  [[ $EUID -eq 0 ]] || die "php mode must run as root (use sudo)"

  info "Starting PHP security update..."
  upgrade_php
  if verify_php_versions; then
    success "PHP security update complete"
  else
    die "PHP is still vulnerable or end-of-life — see messages above"
  fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Entry point
# ─────────────────────────────────────────────────────────────────────────────

case "$MODE" in
  setup)  run_setup  ;;
  update) run_update ;;
  php)    run_php_update ;;
esac
