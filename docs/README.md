# Brand Platform Documentation

Brand Platform is a self-hosted brand management system for creating and distributing on-brand marketing materials. It combines a Fabric.js canvas editor, a Payload CMS content backend, offline PWA support, and multiple SSO integrations into a single Next.js application deployed on a VPS.

## Key Features

- **Template Builder**: Fabric.js canvas editor with per-brand design constraints
- **Brand Management**: Color palettes, typography specs, logo sets, imagery guidelines, layout systems
- **Offline Support**: Service worker caching and background sync (PWA)
- **Dual Authentication**: better-auth (frontend) + Payload (admin panel)
- **OIDC SSO**: OIDC login via Pocket-ID or another OIDC provider (`genericOAuth` plugin, `providerId: 'yunohost'`)
- **WordPress SSO**: JWT-based single sign-on with zero-trust audit trail
- **Role-Based Access**: `admin` (Super-Admin), `sub-admin`, `creator`, `viewer` (+ transient `yunohost_setup`)
- **Asset Management**: Downloadable design files (InDesign, Figma, etc.)
- **User Creations**: Personal workspace for template customizations
- **Team Invitations**: Admin-managed invitation flow with 7-day expiry tokens
- **Activity Logging**: Platform-wide audit trail with configurable retention (default: 180 days)
- **Rate Limiting & Quotas**: Per-IP and per-user auth rate limiting; per-brand template and storage quotas

## Architecture

```mermaid
graph TB
  Browser -->|HTTPS| Caddy

  subgraph VPS ["VPS — Docker Compose"]
    Caddy["Caddy 2\nAuto-TLS + reverse proxy"]
    App["Next.js 16\nport 3000, loopback only"]
    PG["PostgreSQL 16"]
    SW["Service Worker + IndexedDB\noffline caching"]
    Caddy --> App
    App --> PG
    App -.->|PWA| SW
  end

  App <-->|"OIDC (genericOAuth)"| OIDC["Pocket-ID\nOIDC SSO"]
  App -->|"JWT SSO"| WP["WordPress\nSSO plugin"]
```

**Data flow**: Brands → ColorPalettes / TypographySpecs / LogoSets / Guidelines / LayoutSystems → Templates + ComponentLibraries → UserCreations

## Tech Stack

Versions from `package.json`:

| Category | Technologies |
|----------|--------------|
| **Framework** | Next.js 16.5 (App Router), React 19.2, TypeScript 5.7 |
| **CMS** | Payload CMS 3.97 (`@payloadcms/db-postgres`, Lexical, `@payloadcms/plugin-search`) |
| **Database** | PostgreSQL 16 (`postgres:16.16-alpine`) |
| **Auth** | better-auth 1.7 (frontend), Payload auth (admin) |
| **SSO** | OIDC (e.g. Pocket-ID), WordPress (JWT) |
| **Canvas** | Fabric.js 7.4 |
| **UI** | Radix UI, Tailwind CSS 4.3, CVA |
| **Icons** | Tabler Icons |
| **i18n** | next-intl 4.17 (de/en) |
| **Offline** | Serwist 9.6, IndexedDB (idb 8) |
| **Runtime** | Node.js (`^20.19.0 \|\| >=22.12.0`), pnpm 9/10 |
| **Deployment** | Docker Compose, Caddy 2, Hetzner VPS |
| **Testing** | Vitest 4.1 (integration), Playwright 1.56 (E2E) |

## Getting Started

### Local Development

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Set up environment**
   ```bash
   cp .env.example .env
   # Edit .env — set DATABASE_URI, PAYLOAD_SECRET, BETTER_AUTH_SECRET, BETTER_AUTH_URL
   ```

3. **Run migrations and start dev server** (the Postgres adapter uses `push: false`, so schema changes only arrive via `src/migrations/`)
   ```bash
   pnpm payload migrate
   pnpm dev
   ```

4. **Seed sample data** (optional)
   ```bash
   pnpm seed
   ```

5. **Log in** (after seeding)
   - URL: `http://localhost:3000/login`
   - Email: `admin@example.com` / Password: printed once by `pnpm seed` (or the value of `SEED_ADMIN_PASSWORD`) *(dev seed data only)*
   - Payload admin: `http://localhost:3000/admin`

### Production Deployment

See [Deployment Guide](./deployment.md) for the full VPS setup. In short:

```bash
cp .env.example .env
# Fill in all required values including DOMAIN, secrets
scp .env deploy/setup.sh root@<server-ip>:/root/
ssh root@<server-ip> bash /root/setup.sh
```

The script handles Docker install, SSH hardening, UFW, repo clone, image build, migrations, and TLS.

## Roles

| Role | Description | Permissions |
|------|-------------|-------------|
| `admin` | Super-Admin | Full access, user management, platform settings |
| `sub-admin` | Sub-Admin | All brand content + `/dashboard` overview; no user/invitation/settings/SSO pages |
| `creator` | Content creators | Create/edit templates and brand assets |
| `viewer` | Read-only users (default) | View published content, own creations |
| `yunohost_setup` | Transient SSO user | No data access until TOTP setup is complete |

## Documentation Index

### Getting Started
- [Quick Reference](./quick-reference.md) — Common commands, patterns, and troubleshooting

### Core
1. [Architecture Overview](./architecture.md) — System design and data flow
2. [Authentication](./authentication.md) — better-auth, Pocket-ID OIDC, 2FA
3. [Collections](./collections.md) — Payload CMS collections and relationships
4. [Environment Variables](./environment-variables.md) — Configuration reference

### Features
5. [Template System](./template-system.md) — Canvas editor, constraints, and permissions
6. [Offline Mode](./offline-mode.md) — Service workers, caching, and sync
7. [UI Components](./ui-components.md) — Design system and component library

### Administration
8. [Development Guide](./development.md) — Workflow, best practices, testing, and debugging
9. [Deployment](./deployment.md) — Production deployment on Hetzner VPS with Docker Compose + Caddy
10. [Admin UI](./admin-ui.md) — `/admin` (Payload) vs `/dashboard` (frontend management)
11. [WordPress SSO](./wordpress-sso.md) — Single sign-on integration
12. [WordPress Plugins](./wordpress-plugins.md) — SSO, dashboard widget, and user menu plugins (internals & security)
13. [API Reference](./api-reference.md) — REST endpoints
