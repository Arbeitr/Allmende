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
WORDPRESS_URL=http://wordpress.local

# SSO Cookie Domain (production only)
# Set this to your root domain to enable cross-subdomain cookies
# SSO_COOKIE_DOMAIN=.yourdomain.com

# Caddy reverse proxy domain (production)
DOMAIN=your-domain.com
```

## Development Setup

Create a `.env.local` file in the project root:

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
SSO_JWT_SECRET=local-dev-jwt-secret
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

## Variable Reference

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URI` | Yes | PostgreSQL connection string |
| `PAYLOAD_SECRET` | Yes | Encryption key for Payload CMS |
| `BETTER_AUTH_URL` | Yes | Base URL for better-auth |
| `BETTER_AUTH_SECRET` | Yes | Encryption key for better-auth sessions |
| `NEXT_PUBLIC_APP_URL` | No | Public URL for auth client (defaults to `http://localhost:3000`) |
| `WORDPRESS_SSO_SECRET` | No | Shared secret for WordPress SSO HMAC signatures |
| `WORDPRESS_URL` | No | WordPress site URL (used by SSO, health check, telemetry) |
| `SSO_JWT_SECRET` | No | JWT signing secret for WordPress SSO tokens |
| `SSO_COOKIE_DOMAIN` | No | Domain for cross-subdomain cookies (production) |
| `WORDPRESS_SSO_SOFT_DELETE` | No | Use soft delete instead of hard delete for WP users |
| `S3_BUCKET` | No | S3 bucket name (if using S3 storage adapter) |
| `S3_ACCESS_KEY_ID` | No | S3 access key (if using S3 storage adapter) |
| `S3_SECRET_ACCESS_KEY` | No | S3 secret key (if using S3 storage adapter) |
| `S3_REGION` | No | S3 region (if using S3 storage adapter) |
| `S3_ENDPOINT` | No | S3 endpoint URL (if using S3-compatible storage) |
| `RESEND_API_KEY` | No | Resend API key for sending invitation emails |
| `INVITATION_DAILY_LIMIT` | No | Maximum invitations per admin user per day (default: `10`) |
| `ACTIVITY_LOG_RETENTION_DAYS` | No | Days to keep ActivityLog entries before cleanup (default: `180`) |
| `AUTH_RATE_LIMIT_PER_IP` | No | Max auth attempts per IP per 60 sec (default: `10`) |
| `AUTH_FAILURE_LIMIT` | No | Max failed auth attempts before user lockout (default: `5`) |
| `AUTH_LOCKOUT_BASE_SEC` | No | Lockout window in seconds (default: `900` = 15 min) |
| `DOMAIN` | Production | Domain name for Caddy TLS (no `https://`, no trailing slash) |
