# Production Deployment

This guide covers deploying Brand Platform to a self-managed VPS using Docker Compose + Caddy.

## Infrastructure

| Component | Choice | Notes |
|-----------|--------|-------|
| Server | Hetzner CX33 | 4 vCPU, 8 GB RAM, 80 GB SSD |
| OS | Ubuntu 24.04 LTS | |
| Reverse proxy | Caddy 2 | Auto TLS via Let's Encrypt |
| Database | PostgreSQL 16 (Docker) | Local, no managed DB needed |
| DNS | Cloudflare | DNS-only mode (gray cloud) — required for Caddy ACME |

## Deployment Flow

```mermaid
flowchart TD
  A["Fill in .env"] --> B["scp .env + setup.sh to server"]
  B --> C["Run setup.sh as root"]
  C --> D["Generate deploy key · add to GitHub"]
  D --> E["Phase A: System hardening\nDocker · swap · deploy user · SSH · UFW · fail2ban"]
  E --> F["Phase B: App deployment\ngit clone → pull release images → docker compose up"]
  F --> G["Poll /api/health/ready until 200"]
  G --> H["Migrations\nPayload + better-auth"]
  H --> I["Print manual steps\nRemoves .env + setup.sh from root home"]
```

## Prerequisites

- Domain A record pointing to the server IP (**Cloudflare proxy disabled**, gray cloud — required for TLS)
- SSH key added to Hetzner during server creation
- Admin access to the GitHub repo (to add a read-only Deploy Key)
- `.env` filled in — including `GITHUB_REPO_URL` and optionally `GIT_BRANCH` (default: `main`)

## First Deploy

### 1. Fill in `.env`

```bash
cp .env.example .env
# Edit .env — set all required values (DOMAIN, passwords, secrets, etc.)
```

### 2. Copy files and run setup

```bash
scp .env deploy/setup.sh root@<server-ip>:/root/
ssh root@<server-ip> bash /root/setup.sh
```

Setup takes ~5–8 min. At the clone step it generates a read-only SSH deploy key (`/root/.ssh/brand-platform_deploy`), prints the public key and waits. Add it at `https://github.com/<owner>/<repo>/settings/keys/new` **without** write access, then press Enter. GitHub's SSH host key is pinned from `api.github.com/meta` (no trust-on-first-use).

**What it does automatically:**
- Installs Docker (official repo), UFW, fail2ban, unattended-upgrades
- Creates 2 GB swapfile
- Creates `deploy` user (sudo NOPASSWD + docker group) with your SSH key
- Hardens SSH (root login disabled, deploy user only, 8 directives)
- Configures UFW firewall (22, 80, 443 only)
- Clones repository
- Checks out the newest release and pulls its app and migrator images (other `GIT_BRANCH` values are built on the server)
- Starts all services
- Waits for health check
- Runs all Payload + better-auth migrations
- Removes sensitive files from root home
- Prints remaining manual steps

> ⚠ Setup disables root SSH login and only allows the `deploy` user, whose `authorized_keys` are copied from `/root/.ssh/authorized_keys`. Make sure your public key is in that file first, otherwise only the provider's web console will get you back in.

Afterwards, continue with [After deploy completes](#3-after-deploy-completes). Updates work as described in [Updates](#updates) (`sudo bash /srv/brand-platform/deploy/setup.sh --update`).

### 3. After deploy completes

**Create Payload CMS admin** (content management):

Navigate to `https://your-domain.com/admin` — Payload shows a "Create first user" form on first visit.

**Create better-auth admin** (frontend login):

> ⚠ `requireEmailVerification` is enabled in production. The account will not be able to log in until email is verified. If `RESEND_API_KEY` is not set, run the SQL step below — it marks the account verified immediately.

```bash
# 1. Create account
curl -s -X POST https://your-domain.com/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"<strong-password>","name":"Admin"}'

# 2. Mark email verified + set admin role (required if no Resend key set)
cd /srv/brand-platform
docker compose exec postgres psql -U payload -d brand_platform -c \
  "UPDATE \"user\" SET \"emailVerified\" = true, role = 'admin' WHERE email = 'admin@example.com';"
```

Then log in at `https://your-domain.com/login`.

> **Cloudflare users**: Switch from DNS-only (gray cloud) to proxied (orange cloud) only **after** Caddy has issued the TLS certificate:
> ```bash
> ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose logs caddy | grep obtained"
> ```

### Client IP and rate limiting

The app rate-limits by the `X-Real-IP` header only; `X-Forwarded-For` is ignored because clients can spoof it. The [Caddyfile](../Caddyfile) sets `X-Real-IP` to Caddy's resolved `{client_ip}` (overwriting any client-supplied value). The app must therefore only be reachable through Caddy (it binds to `127.0.0.1`).

Trust for upstream proxies is configured **in Caddy**, not in the app. With Cloudflare proxied (orange cloud), set the Cloudflare ranges (https://www.cloudflare.com/ips/) in `.env` so Caddy reads `CF-Connecting-IP`:

```env
CADDY_TRUSTED_PROXIES=173.245.48.0/20 103.21.244.0/22 ...   # space-separated, all Cloudflare IPv4 + IPv6 ranges
```

Without it Caddy trusts only private ranges, so behind Cloudflare all users would share Cloudflare edge IPs. Verify with `curl -H 'X-Forwarded-For: 1.2.3.4' https://your-domain/api/health` that spoofed headers do not change the rate-limit IP.

## Updates

SSH into the server and run:

```bash
sudo bash /srv/brand-platform/deploy/setup.sh --update
```

With `GIT_BRANCH=main` (default), this deploys the newest [release](#releases-and-versions): it pulls the release's images, checks out its tag and continues with that version of `setup.sh`, so nothing is compiled on the server. It then takes a database backup, validates `.env` by booting the new image once (aborting before anything is stopped if validation fails), runs migrations against the running database, recreates the services, waits for health and prunes old images, keeping the new and the previous release.

If the release's images can't be pulled (still being built, or packages not public), nothing is deployed.

Any other `GIT_BRANCH` (testing branches, forks) is built from source on the server instead, tagged `local`. The update checks out the branch first and continues with that branch's `setup.sh`.

### Releases and versions

Releases are numbered `vYYYY.M.N` (UTC month; `N` counts releases within the month, starting at 0). For every merge into `main` that changes more than documentation (`docs/`, issue templates, `*.md`), and after all required checks pass, CI pushes `ghcr.io/arbeitr/allmende` and `ghcr.io/arbeitr/allmende-migrator` (`linux/amd64`) and then creates the tag and [GitHub release](https://github.com/Arbeitr/Allmende/releases). There is nothing to bump by hand. Notes starting with "⚠ Contains database migrations" deserve a look before updating. Servers always move forward, and only the newest release is supported. Each release also carries the [WordPress plugin](wordpress-plugins.md#building-and-installing) ZIPs and checksums; the plugins keep their own version numbers.

Super-admins see the running version and commit on `/dashboard`; the app also logs both at startup, and GlitchTip uses the version as the release. No public endpoint returns it. A build without the version args shows `dev`; commits after the newest tag show as e.g. `v2027.1.0-2-gabc1234`.

When a newer release exists, super-admins also see an "Update available" notice there with a link to its notes. For this the server asks `api.github.com` at most every six hours and stays silent if that fails. `dev` and branch builds skip the check; `UPDATE_CHECK_ENABLED=false` turns it off. Nothing updates on its own.

`setup.sh` records the deployed release as `IMAGE_TAG` in `.env`, so a manual `docker compose up -d` keeps it. Don't run `docker compose build` on a release server: it would replace the release image with a local build.

> **One-time switch:** the first `--update` onto a version with prebuilt images still runs the old script and builds on the server (showing `dev`). Run it a second time.
>
> **Maintainer, once after the first push:** make both GHCR packages public, otherwise servers can't pull them.

**Migrating from a PAT:** the first `--update` on an older server generates the deploy key, prints the public key if GitHub doesn't know it yet (add it as a read-only Deploy Key and re-run), switches `origin` to SSH and removes the PAT rule from `/root/.gitconfig`. Afterwards delete `GITHUB_PAT` from `/srv/brand-platform/.env` and revoke the token on GitHub.

**Rotating the key:** delete `/root/.ssh/brand-platform_deploy*`, remove the old Deploy Key on GitHub, and run `--update` again.

> **Note**: Root SSH is disabled after first setup. Updates always use the `deploy` user.

### PHP security updates (WordPress / YunoHost hosts)

```bash
sudo bash ~/setup.sh --php   # on the PHP host, after copying deploy/setup.sh there
```

No `.env` needed. On the target host this:

- adds `ppa:ondrej/php` on Ubuntu (Debian/YunoHost keeps its Sury repo) and upgrades all installed PHP packages
- on the WordPress host (`/etc/nginx/sites-available/wordpress`), migrates to PHP 8.4: installs matching `php8.4-*` extensions, switches the nginx socket (backup: `wordpress.bak-php<old>`), stops and disables the old `php*-fpm` (packages kept for rollback)
- fails if an active PHP-FPM is end-of-life (< 8.2) or below the fixed release for CVE-2026-109618/109619 (8.2.35, 8.3.36, 8.4.27, 8.5.12) — rerun once the repository ships the fix

The command is idempotent. YunoHost PHP is patched on its current branch only.

**Rollback (WordPress):** `cp /etc/nginx/sites-available/wordpress.bak-php8.3 /etc/nginx/sites-available/wordpress && systemctl enable --now php8.3-fpm && systemctl reload nginx`

## Verifying the Stack

```bash
ssh deploy@<server-ip>
cd /srv/brand-platform

docker compose ps                         # All containers running
docker compose logs caddy | grep obtained  # TLS cert issued
curl https://your-domain.com/api/health   # Returns {"status":"ok"}
curl https://your-domain.com/api/health/ready  # Returns {"status":"ok","db":"ok",...}
```

## Observability

| Concern | Where |
|---------|-------|
| Logs | Structured JSON (pino) on stdout of every container: `docker compose logs -f app \| jq`. Level via `LOG_LEVEL`. Personal data (emails, tokens, cookies, IPs) is redacted; user identifiers appear only as keyed hashes (`user`, `src/lib/logger.ts`). Use `createLogger('module')` in server code (ESLint `no-console`). |
| Request ids | Caddy sets `X-Request-Id`; use `getRequestLogger(request, 'module')` to bind it to log lines. |
| Errors | Reports to any Sentry-compatible tracker (e.g. your existing GlitchTip) when `GLITCHTIP_DSN` is set. Events are sent by a small fetch-based reporter (`src/lib/error-tracking.ts`, no SDK) and scrubbed there: no user, cookies, headers, bodies, query strings, breadcrumbs or server name; emails in messages are masked. Log error messages/stacks mask emails too. |
| Metrics | `GET /api/metrics` (Prometheus format, `Authorization: Bearer $METRICS_TOKEN`; 404 if no token set). Caddy only serves `/api/metrics` and `/api/health/dependencies` to IPs in `OBSERVABILITY_ALLOWED_IPS` (space-separated CIDRs, default loopback only), so add your Kuma/Prometheus host or VPN range to `.env`: HTTP counters/latency (`withMetrics`), `brand_platform_db_up`, `rate_limit_hits_total`, `security_events_total`, Node defaults. |
| Security events | `securityEvent()` (`src/lib/security-events.ts`) logs `event: security.*`, increments a counter and, for `critical` severity, reports to GlitchTip and emails admins (Resend, 15 min cooldown per event/subject). |
| Status page | Point your existing Uptime Kuma at the platform. `status/provision-monitors.py` (header explains usage) creates monitors for the app, `/api/health/dependencies` (DB + Payload queries + WordPress + Pocket-ID), keyword checks on `/`, `/login` and `/brand`, WordPress, Pocket-ID and Resend plus a status page. Use generic monitor names if the page is public. |

Optional: `deploy/observability/docker-compose.yml` is a standalone Uptime Kuma + GlitchTip stack for hosts that don't have them yet. It is not part of the platform stack; run it elsewhere behind your own reverse proxy.

When the monitor runs on another host, point `status/provision-monitors.py` at the public URLs, set `OBSERVABILITY_ALLOWED_IPS` and use `https://<DOMAIN>/api/health/dependencies` instead of the internal `app:3000` URL.

## Content Security Policy

The app enforces a nonce-based CSP from `src/proxy.ts` (`script-src 'self' 'nonce-…' 'strict-dynamic'`, no `unsafe-inline`/`unsafe-eval`); Caddy does not set one. To debug a suspected violation, set `CSP_REPORT_ONLY=true`: the policy is then sent as `Content-Security-Policy-Report-Only` and violations are logged as `CSP violation` (`event: csp.violation`) by `/api/csp-report`.

Nonces make pages dynamically rendered. WordPress is unaffected (the policy only applies to platform pages; `connect-src` keeps `WORDPRESS_URL`).

## Single-Instance Constraints

The platform is designed to run as **exactly one app container**. Several parts keep state on the local disk or in process memory:

| State | Where | Effect with more than one instance |
|-------|-------|------------------------------------|
| Uploaded media | Local disk, `/srv/brand-platform-media` → `/app/media` | Files uploaded on one instance are missing on the others |
| Resized image variants | Local disk, `/srv/brand-platform-cache` → `/app/.cache/media-variants` | Cache is per instance (no correctness issue, only duplicate work) |

Rate limits, auth lockouts and TOTP replay protection are stored in Postgres (`rate_limiter`, `yunohost_used_totp`), so they are shared between instances and survive restarts. Auth, lockout and SSO-finalize checks fail closed: if the store errors, the request is denied (HTTP 503). Telemetry limits fail open.

Pending SSO sessions are stored in Postgres (`yunohost_pending_sessions`) and work across instances.

**Before scaling out**, move media to shared object storage (e.g. a Payload S3 storage adapter), and put the instances behind a load balancer.

## Maintenance

### View logs

```bash
docker compose logs -f app       # App logs (live, JSON)
docker compose logs -f caddy     # Caddy/TLS logs
docker compose logs -f postgres  # Database logs
```

Container logs are rotated (`json-file`, 10 MB × 3 files per service). Containers have memory/CPU limits that can be overridden in `.env` (`APP_MEM_LIMIT`, `APP_CPUS`, `POSTGRES_MEM_LIMIT`, `POSTGRES_CPUS`, `CADDY_MEM_LIMIT`, `CADDY_CPUS`). The app runs under `tini` with an exec-form `CMD`, so `docker compose stop` shuts Node down gracefully (30 s grace period). Image tags for `postgres` and `caddy` are pinned in `docker-compose.yml`; bump them deliberately (PostgreSQL major upgrades need a dump/restore).

### Database backup

```bash
cd /srv/brand-platform
docker compose exec postgres pg_dump -U payload brand_platform > backup-$(date +%Y%m%d).sql
```

Automatic gzip-compressed backups are taken before every update at `/srv/backup-pre-update-<timestamp>-<version>.sql.gz`, named after the version that was running (`unknown` if the app was down or unversioned). A failed or empty backup aborts the update; set `SKIP_BACKUP=1` to override. Only the newest `BACKUP_KEEP` (default 5) are kept.

### Restore backup

```bash
docker compose exec -T postgres psql -U payload brand_platform < backup-20260425.sql
```

## Troubleshooting

### SSL_ERROR_INTERNAL_ERROR_ALERT

Caddy is serving a self-signed cert because the `DOMAIN` variable is not set or wrong.

```bash
grep DOMAIN /srv/brand-platform/.env
# Should be: DOMAIN=your-domain.com (no https://, no trailing slash)
docker compose up -d --force-recreate caddy
docker compose logs caddy | grep -E "obtained|error"
```

### App not starting

```bash
docker compose logs app | tail -50
```

Common causes: missing env vars, database not ready, canvas native deps missing.

### Health check failing

The healthcheck uses `http://127.0.0.1:3000/api/health/ready`, which also checks the database. A 503 means the app is up but cannot reach Postgres. Check:

```bash
docker compose exec app wget -qO- http://127.0.0.1:3000/api/health/ready
docker compose ps postgres
```

### better-auth tables missing

Run the better-auth migration manually:

```bash
cd /srv/brand-platform
docker compose --profile migrate run --rm migrator sh -c "node_modules/.bin/better-auth migrate"
```

### Git clone failed

The most common causes are a missing Deploy Key on GitHub or a wrong repo URL.

```bash
# On the server, verify the values in .env
grep -E 'GITHUB_REPO_URL|GIT_BRANCH' /srv/brand-platform/.env 2>/dev/null || grep -E 'GITHUB_REPO_URL|GIT_BRANCH' ~/.env

# Show the public key to add as a read-only Deploy Key, and test access
sudo cat /root/.ssh/brand-platform_deploy.pub
sudo GIT_SSH_COMMAND="ssh -i /root/.ssh/brand-platform_deploy -o IdentitiesOnly=yes -o UserKnownHostsFile=/root/.ssh/brand-platform_known_hosts" \
  git ls-remote git@github.com:<owner>/<repo>.git HEAD
```

Once corrected, re-run `bash /root/setup.sh` (first install) or `sudo bash /srv/brand-platform/deploy/setup.sh --update`.

### Docker build failed (pnpm engine error)

Only servers with a `GIT_BRANCH` other than `main` build images. If the build fails with a message like `ERR_PNPM_UNSUPPORTED_ENGINE` or corepack downloads pnpm@11:

```bash
# On the server, rebuild with no cache after a codebase fix
cd /srv/brand-platform
docker compose build --no-cache app
```

The Dockerfile uses `corepack prepare pnpm@10 --activate` to pin the version. If you see this error on a freshly cloned copy, verify the Dockerfile contains that pin in both the `deps` and `builder` stages.

### Migrations failed

Check which migration failed:

```bash
cd /srv/brand-platform
docker compose --profile migrate logs migrator
```

Re-run migrations manually after fixing:

```bash
# Payload schema migrations
docker compose --profile migrate run --rm migrator

# better-auth migrations only
docker compose --profile migrate run --rm migrator sh -c "node_modules/.bin/better-auth migrate"
```

### Update rollback

Before every update, `setup.sh` creates a gzip backup at `/srv/backup-pre-update-<timestamp>-<version>.sql.gz` (aborts the update if it fails; `SKIP_BACKUP=1` opts out, `BACKUP_KEEP` sets retention, default 5).

```bash
# List available backups
ls -lh /srv/backup-pre-update-*.sql.gz

# Stop the app and restore
cd /srv/brand-platform
docker compose down
docker compose up -d postgres
sleep 5
docker compose exec -T postgres psql -U payload brand_platform < <(gunzip -c /srv/backup-pre-update-<timestamp>-<version>.sql.gz)
```

Before starting the app again, switch back to the release that wrote the backup (the `<version>` in its file name):

```bash
sudo git reset --hard <version>
sed -i 's/^IMAGE_TAG=.*/IMAGE_TAG=<version>/' .env
docker compose up -d
```

On a branch build, reset to the matching commit instead and run `docker compose build` before `up -d`.

