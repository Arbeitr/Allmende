# Environment Variables

This document describes all environment variables needed for the Brand Platform with SSO integration.

## Required Variables

```bash
# Database
DATABASE_URI=postgresql://user:password@localhost:5432/brand_platform

# Payload CMS
PAYLOAD_SECRET=your-payload-secret-key-min-32-chars

# Better Auth
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=your-better-auth-secret-key-min-32-chars

# WordPress SSO (optional)
WORDPRESS_SSO_SECRET=shared-secret-with-wordpress
WORDPRESS_URL=https://wordpress.yourdomain.com

# SSO Cookie Domain (production only)
# Set this to your root domain to enable cross-subdomain cookies
# SSO_COOKIE_DOMAIN=.yourdomain.com

# Caddy reverse proxy domain (production)
DOMAIN=your-domain.com
```

## Development Setup

Create a `.env` file in the project root:

```bash
# Database (local PostgreSQL)
DATABASE_URI=postgresql://postgres:postgres@localhost:5432/brand_platform

# Payload CMS
PAYLOAD_SECRET=development-secret-key-for-local-dev-only

# Better Auth
BETTER_AUTH_URL=http://localhost:3000
BETTER_AUTH_SECRET=development-auth-secret-for-local-dev

# WordPress SSO (for local WordPress development)
WORDPRESS_SSO_SECRET=local-dev-sso-secret
WORDPRESS_URL=http://wordpress.local
```

## Production Setup

For production, ensure:

1. **Strong Secrets**: Use cryptographically random strings (min 32 characters)
   ```bash
   openssl rand -base64 32
   ```

2. **HTTPS**: All URLs should use HTTPS in production

3. **Cookie Domain**: Set `SSO_COOKIE_DOMAIN` for cross-subdomain SSO
   ```bash
   SSO_COOKIE_DOMAIN=.yourdomain.com
   ```

## WordPress Configuration

Add these to your WordPress `wp-config.php`:

```php
// Brand Platform SSO
define('BRAND_PLATFORM_URL', 'https://brand.yourdomain.com');
define('BRAND_PLATFORM_SSO_SECRET', 'same-secret-as-WORDPRESS_SSO_SECRET');
```

## Deployment Variables

These variables are only needed by `deploy/setup.sh` and `deploy/deploy-remote.sh`. They are not used at runtime by the application.

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GITHUB_REPO_URL` | Deploy only | — | Full HTTPS clone URL of the private repo (e.g. `https://github.com/owner/repo.git`) |
| `GITHUB_PAT` | Deploy only | — | GitHub fine-grained PAT with **Contents: read-only** scope |
| `GIT_BRANCH` | Deploy only | `main` | Branch to deploy |
| `POSTGRES_PASSWORD` | Yes | — | PostgreSQL superuser password — must match the password component in `DATABASE_URI` |

## Variable Reference

All runtime variables below are validated at server start by `src/lib/env.ts` (zod). Invalid values stop the app with a list of errors; empty values (`NAME=`) count as unset. Validation is skipped during `next build`.

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URI` | Yes | PostgreSQL connection string |
| `PAYLOAD_SECRET` | Yes | Encryption key for Payload CMS (min 16 characters; use 32+) |
| `BETTER_AUTH_URL` | Yes | Base URL for better-auth (`http(s)` URL) |
| `BETTER_AUTH_SECRET` | Yes | Encryption key for better-auth sessions (min 16 characters; use 32+) |
| `NEXT_PUBLIC_APP_URL` | Yes | Public app URL — **baked into the Docker image as a build ARG**; must be set before building (e.g. `https://yourdomain.com`). Not validated at runtime |
| `DOMAIN` | Production | Domain name for Caddy TLS (no `https://`, no trailing slash). Read by Caddy only |
| `WORDPRESS_SSO_SECRET` | No | Shared secret for WordPress SSO HMAC signatures |
| `WORDPRESS_SSO_SECRET_PREVIOUS` | No | Previous secret, also accepted when verifying inbound WordPress signatures during a [secret rotation](wordpress-sso.md#secret-rotation) |
| `WORDPRESS_URL` | When WordPress SSO is enabled | WordPress site URL (used by SSO, health check, telemetry); no default. Must be `http(s)`. With `NODE_ENV=production` it must be HTTPS on a non-private host (no `localhost`, loopback, RFC1918 or link-local addresses), otherwise the app refuses to start. For a local production build (`pnpm build && pnpm start`), leave it unset or use a public HTTPS URL |
| `SSO_COOKIE_DOMAIN` | No | Domain for cross-subdomain cookies (production) |
| `WORDPRESS_SSO_SOFT_DELETE` | No | `true` or `false` (default `false`): deactivate WP users instead of deleting them |
| `RESEND_API_KEY` | No | Resend API key for sending invitation emails |
| `EMAIL_FROM_ADDRESS` | No | From address for platform emails (default: `Brand Platform <noreply@brand-platform.com>`) |
| `NEXT_PUBLIC_SERVER_URL` | No | `http(s)` URL used in email templates for account settings links |
| `INVITATION_DAILY_LIMIT` | No | Positive integer: maximum invitations per admin user per day (default: `10`) |
| `AUDIT_LOG_RETENTION_DAYS` | No | Positive integer: days to keep SsoAuditLog entries before cleanup (default: `90`) |
| `ACTIVITY_LOG_RETENTION_DAYS` | No | Positive integer: days to keep ActivityLog entries before cleanup (default: `180`) |
| `MEDIA_VARIANT_CACHE_MAX_MB` | No | Positive integer: size cap for the resized-image cache in `.cache/media-variants/` (default: `1024`). Variants unused for 30 days are removed first, then least recently used until under the cap |
| `RATE_LIMIT_AUTH_PER_IP` | No | Positive integer: max auth attempts per IP per 60 sec (default: `10`) |
| `RATE_LIMIT_AUTH_PER_USER` | No | Positive integer: max failed auth attempts before user lockout (default: `5`) |
| `CADDY_TRUSTED_PROXIES` | No | Read by **Caddy**, not the app: space-separated IPs/CIDRs of upstream proxies (e.g. Cloudflare ranges) allowed to supply the real client IP. Default: `private_ranges`. See [deployment](deployment.md#client-ip-and-rate-limiting) |
| `WORDPRESS_SSO_BACKUP_CODE_COUNT` | No | Positive integer: number of one-time backup codes to generate (default: `10`) |
| `YUNOHOST_OIDC_DISCOVERY_URL` | No | HTTPS OIDC discovery URL of the OIDC SSO provider, e.g. Pocket-ID (SSRF-protected; must be public HTTPS host) |
| `YUNOHOST_OIDC_CLIENT_ID` | No | OIDC client ID registered in the OIDC SSO provider (e.g. Pocket-ID) |
| `YUNOHOST_OIDC_CLIENT_SECRET` | No | OIDC client secret registered in the OIDC SSO provider (e.g. Pocket-ID) |
| `POCKET_ID_URL` | No | `http(s)` base URL of the Pocket-ID REST API (e.g. `https://pocket-id.yourdomain.com`) |
| `POCKET_ID_API_KEY` | No | Admin API key from Pocket-ID `/settings/admin/api-keys` |

`NODE_ENV` and `NEXT_PHASE` are set by Node/Next.js and need no configuration.

> The OIDC SSO variables keep the legacy `YUNOHOST_` prefix for compatibility; the feature works with any OIDC provider.