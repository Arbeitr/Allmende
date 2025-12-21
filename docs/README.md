# Brand Platform Documentation

Technical documentation for the Brand Platform authentication, SSO system, and mobile app feasibility.

## Table of Contents

### Platform Documentation
1. [Architecture Overview](./architecture.md) - System design and data flow
2. [Authentication](./authentication.md) - better-auth setup and configuration
3. [Admin User Management](./admin-ui.md) - Frontend admin interface
4. [WordPress SSO](./wordpress-sso.md) - Single sign-on integration with WordPress
5. [API Reference](./api-reference.md) - Auth endpoints and bridge APIs
6. [Environment Variables](./environment-variables.md) - Configuration reference

### Mobile App Documentation
7. [React Native Summary](./react-native-summary.md) - **START HERE** - Executive summary and decision framework
8. [React Native Feasibility](./react-native-feasibility.md) - Comprehensive feasibility study (60+ pages)
9. [React Native Architecture](./react-native-technical-architecture.md) - Technical design and implementation (40+ pages)
10. [React Native Execution Plan](./react-native-execution-plan.md) - Week-by-week project plan (30+ pages)

## Quick Links

- **Login**: `http://localhost:3000/login`
- **Admin Panel**: `http://localhost:3000/admin` (frontend admin UI)
- **User Management**: `http://localhost:3000/admin/users`
- **Payload CMS**: `http://localhost:3000/admin` (content management)
- **WordPress**: `http://qupils.local` (SSO enabled)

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

## Architecture Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                        Brand Platform                           │
├──────────────────┬──────────────────┬──────────────────────────┤
│   Frontend UI    │   Admin Panel    │     Payload CMS          │
│   (localhost)    │   (/admin)       │     (/admin)             │
├──────────────────┴──────────────────┴──────────────────────────┤
│                       better-auth                               │
│              (Single Source of Truth for Users)                 │
├─────────────────────────────────────────────────────────────────┤
│                       PostgreSQL                                │
│    (user, session, account tables + Payload collections)        │
└─────────────────────────────────────────────────────────────────┘
                              │
                              │ JWT SSO Token
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                        WordPress                                 │
│                     (qupils.local)                              │
│              Brand Platform SSO Plugin                          │
└─────────────────────────────────────────────────────────────────┘
```
