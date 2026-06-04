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

## Prerequisites

- Domain A record pointing to the server IP (Cloudflare proxy **disabled**, gray cloud)
- SSH key added to Hetzner during server creation
- GitHub PAT with `repo` read scope (to clone private repo)

## Server Bootstrap (cloud-init)

Use `deploy/cloud-init.yml` when creating the Hetzner server. It:

- Creates a `deploy` user with SSH key
- Hardens SSH (no root/password login)
- Installs Docker (official repo), UFW, fail2ban
- Allocates 2 GB swap
- Opens ports 22, 80, 443
- Clones the repository to `/srv/brand-platform`

After creation, SSH in as the `deploy` user:

```bash
ssh deploy@<server-ip>
```

## Environment Setup

Create `/srv/brand-platform/.env` from the example:

```bash
cp /srv/brand-platform/.env.example /srv/brand-platform/.env
nano /srv/brand-platform/.env
```

Key variables to set for production:

```bash
DATABASE_URI=postgresql://payload:<strong-password>@postgres:5432/brand_platform
PAYLOAD_SECRET=<openssl rand -base64 32>
BETTER_AUTH_SECRET=<openssl rand -base64 32>
BETTER_AUTH_URL=https://your-domain.com
NEXT_PUBLIC_APP_URL=https://your-domain.com
DOMAIN=your-domain.com          # Used by Caddy for TLS
```

See [Environment Variables](./environment-variables.md) for the full reference.

## First Deploy

```bash
cd /srv/brand-platform

# Switch to the correct branch
git checkout dev-sec   # or main once merged

# Build app + migrator images (migrator is a separate profile — must be built explicitly)
docker compose build
docker compose --profile migrate build migrator
docker compose up -d

# Wait for app to be healthy, then run Payload migrations
docker compose --profile migrate run --rm migrator

# Run better-auth schema migrations
docker compose --profile migrate run --rm migrator sh -c "node_modules/.bin/better-auth migrate"
```

The build takes ~3-4 minutes on CX33. All 9 Payload migrations run automatically.

## Verifying the Stack

```bash
# Check container status
docker compose ps

# App logs
docker compose logs app

# Caddy TLS status (should show "certificate obtained successfully")
docker compose logs caddy
```

The app is healthy when `/api/health` returns 200.

## Creating the First Admin Account

### Payload CMS admin (content management)

Navigate to `https://your-domain.com/admin` — Payload shows a "Create first user" form on first visit.

### Better-auth admin (frontend login)

```bash
# 1. Create account via API
curl -s -X POST https://your-domain.com/api/auth/sign-up/email \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@example.com","password":"<strong-password>","name":"Admin"}'

# 2. Mark email verified + set admin role
docker compose exec postgres psql -U payload -d brand_platform -c \
  "UPDATE \"user\" SET \"emailVerified\" = true, role = 'admin' WHERE email = 'admin@example.com';"
```

Then log in at `https://your-domain.com/login`.

## Automated Deploys (GitHub Actions)

`.github/workflows/deploy.yml` runs on push to `main`:

1. SSHes into the server
2. `git pull`
3. `docker compose up -d --build`
4. Runs Payload migrations
5. Prunes old Docker images

**Required GitHub secrets:**

| Secret | Value |
|--------|-------|
| `DEPLOY_HOST` | Server IP or hostname |
| `DEPLOY_SSH_KEY` | Private SSH key for the `deploy` user |

## Maintenance

### Update application

> **Important**: The migrator is a separate Docker image from the app. `docker compose up -d --build` does **not** rebuild it. Always rebuild the migrator explicitly after a `git pull` that includes new migration files, otherwise the migrator runs stale code and silently reports "Done." without applying new migrations.

```bash
cd /srv/brand-platform
git pull
docker compose down
docker compose build --no-cache
docker compose --profile migrate build --no-cache migrator
docker compose up -d
docker compose --profile migrate run --rm migrator
docker image prune -f
```

### View logs

```bash
docker compose logs -f app       # App logs (live)
docker compose logs -f caddy     # Caddy/TLS logs
docker compose logs -f postgres  # Database logs
```

### Database backup

```bash
docker compose exec postgres pg_dump -U payload brand_platform > backup-$(date +%Y%m%d).sql
```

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

The healthcheck uses `http://127.0.0.1:3000/api/health`. If it fails, check:

```bash
docker compose exec app wget -qO- http://127.0.0.1:3000/api/health
```

### better-auth tables missing

Run the better-auth migration:

```bash
docker compose --profile migrate run --rm migrator sh -c "node_modules/.bin/better-auth migrate"
```
