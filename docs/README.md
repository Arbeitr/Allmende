# Brand Platform Documentation

Technical documentation for the Brand Platform authentication and SSO system.

## Table of Contents

### Getting Started

- [Quick Reference](./quick-reference.md) - ⚡ Common commands, patterns, and troubleshooting

### Core Documentation

1. [Architecture Overview](./architecture.md) - System design and data flow
2. [Authentication](./authentication.md) - better-auth setup and configuration
3. [Collections](./collections.md) - Payload CMS collections and relationships
4. [Environment Variables](./environment-variables.md) - Configuration reference

### Features

5. [Template System](./template-system.md) - Canvas editor, constraints, and permissions
6. [Offline Mode](./offline-mode.md) - Service workers, caching, and sync
7. [UI Components](./ui-components.md) - Design system and component library

### Administration

8. [Development Guide](./development.md) - Workflow, best practices, testing, and debugging
9. [Deployment](./deployment.md) - Production deployment on Hetzner VPS with Docker Compose + Caddy
10. [Admin User Management](./admin-ui.md) - Frontend admin interface
11. [WordPress SSO](./wordpress-sso.md) - Single sign-on integration
12. [API Reference](./api-reference.md) - REST and GraphQL endpoints

## Quick Links

- **Login**: `http://localhost:3000/login`
- **Frontend Admin**: `http://localhost:3000/admin/users` (user management, invitations, WordPress SSO)
- **Payload CMS**: `http://localhost:3000/admin` (content management — collections, media)
- **WordPress**: `http://wordpress.local` (SSO enabled)

## Getting Started

1. **Install dependencies**
   ```bash
   pnpm install
   ```

2. **Set up environment**
   ```bash
   cp .env.example .env.local
   # Edit .env.local with your values
   ```

3. **Run database migrations**
   ```bash
   pnpm dev  # Payload auto-creates tables
   ```

4. **Seed the database**
   ```bash
   pnpm seed
   ```

5. **Login with admin**
   - Email: `admin@example.com`
   - Password: `admin123`

## Roles

| Role | Description | Permissions |
|------|-------------|-------------|
| `admin` | Platform administrators | Full access, user management |
| `creator` | Content creators | Create/edit templates, brands |
| `viewer` | Read-only users | View published content only |

## Key Features

- **Template Builder**: Fabric.js-based canvas editor with brand constraint enforcement
- **Brand Management**: Color palettes, typography, logos, and guidelines
- **Offline Support**: Service worker caching and background sync
- **Dual Authentication**: better-auth (frontend) + Payload (admin)
- **WordPress SSO**: JWT-based single sign-on with zero-trust audit trail
- **Role-Based Access**: Admin, Creator, and Viewer roles
- **Asset Management**: Downloadable design files (InDesign, Figma, etc.)
- **User Creations**: Personal workspace for template customizations
- **Team Invitations**: Admin-managed invitation flow with 7-day expiry tokens
- **Activity Logging**: Platform-wide audit trail with configurable retention (default: 180 days)
- **Rate Limiting & Quotas**: Per-IP and per-user auth rate limiting; per-brand template and storage quotas

## Architecture Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                        Brand Platform                           │
├──────────────────┬──────────────────┬──────────────────────────┤
│   Frontend UI    │   Admin Panel    │     Payload CMS          │
│   (Next.js 15)   │   (/admin)       │  (Collections + Media)   │
├──────────────────┴──────────────────┴──────────────────────────┤
│                       better-auth                               │
│              (Single Source of Truth for Users)                 │
├─────────────────────────────────────────────────────────────────┤
│                       PostgreSQL                                │
│    (user, session, account tables + Payload collections)        │
├─────────────────────────────────────────────────────────────────┤
│                   Service Worker + IndexedDB                    │
│              (Offline caching and background sync)              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ JWT SSO Token
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        WordPress                                 │
│                     (wordpress.local)                           │
│              Brand Platform SSO Plugin                          │
└─────────────────────────────────────────────────────────────────┘
```

## Tech Stack

| Category | Technologies |
|----------|--------------|
| **Framework** | Next.js 15 (App Router), React 19, TypeScript |
| **CMS** | Payload CMS 3.x |
| **Database** | PostgreSQL |
| **Auth** | better-auth (frontend), Payload auth (admin) |
| **Canvas** | Fabric.js |
| **UI** | Radix UI, Tailwind CSS v4, CVA |
| **Icons** | Tabler Icons |
| **i18n** | next-intl (de/en) |
| **Offline** | Service Workers, IndexedDB (idb), Serwist |
| **State** | React Context, use-undo, fabric-history |
| **Testing** | Vitest (integration), Playwright (E2E) |
