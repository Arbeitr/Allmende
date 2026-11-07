# Brand Platform

A comprehensive brand management platform built with Payload CMS and Next.js for creating on-brand marketing materials. Enables teams to maintain brand consistency across all marketing touchpoints through centralized brand guidelines, assets, and customizable templates.

## Overview

Brand Platform provides a centralized hub for managing brand identity and creating marketing materials. It features:

- **Brand Identity Management** - Centralized storage for logos, color palettes, typography specs, iconography, imagery guidelines, and layout systems
- **Template Library** - Pre-configured marketing templates with editable elements and brand constraints
- **Visual Editor** - Canvas-based editor powered by Fabric.js for customizing templates
- **Access Control** - Role-based permissions (Super-Admin, Sub-Admin, Creator, Viewer) with brand-scoped access
- **Multi-Format Support** - Templates for social media, print, presentations, emails, web banners, and more
- **Internationalization** - Full i18n support (German and English) via next-intl

## Key Features

### Brand Management
- **Brands** - Store brand name, tagline, mission, values, access level (public/unlisted/private), and multiple logo variations
- **Color Palettes** - Define and enforce brand color schemes with WCAG accessibility info
- **Typography Specs** - Manage approved fonts, weights, and type scales
- **Logo Sets** - Organize primary, secondary, icon, and logomark variations with usage guidelines
- **Iconography Guidelines** - Manage icon libraries with style and usage rules
- **Imagery Guidelines** - Photography and illustration style guidance
- **Layout Systems** - Grid systems, spacing, and layout rules per brand
- **Component Libraries** - Reusable branded UI components
- **Moodboards** - Visual inspiration boards linked to brands
- **Guidelines** - Rich text brand documentation with searchable content

### Template System
- **Visual Canvas Editor** - Fabric.js-powered editor with smart alignment guides, snap-to-grid, and quadtree-accelerated snapping
- **Editable Elements** - Granular permissions (edit content, move, resize, rotate, change colors/fonts)
- **Brand Constraints** - Enforce color palettes, typography specs, character limits, and aspect ratios
- **Locked Elements** - Protect critical brand elements (logos, legal text) from modification
- **Format Presets** - Instagram posts/stories, LinkedIn, A4, business cards, web banners, and more
- **Undo/Redo** - Full canvas history tracking
- **PDF Export** - Export creations as PDF via jsPDF
- **Status Workflow** - Draft, published, and archived states

### PWA & Offline Support
- **Service Worker** (via Serwist) - Cache static assets and API responses for offline access
- **IndexedDB Storage** - Store brands, templates, and user creations locally
- **Background Sync** - Queue actions when offline, sync automatically when reconnected
- **PWA Icons & Manifest** - Installable as a Progressive Web App

### User Experience
- **Dashboard** - Personal overview with recent creations and quick access to brands
- **Template Browser** - Search, filter by category/tags/format, responsive grid layout
- **Command Palette** - Quick search (⌘K/Ctrl+K) for templates and guidelines
- **User Creations** - Personal workspace with template customizations and export options
- **Downloadable Assets** - Brand asset downloads with organized collections
- **Responsive Design** - Mobile-first UI
- **Dark Mode** - Full dark mode support
- **Toast Notifications** - via Sonner
- **Drag & Drop** - Reordering via @dnd-kit

### Authentication & Access Control
- **better-auth** - Email/password authentication with 2FA support
- **OIDC SSO (e.g. Pocket-ID)** - Mandatory TOTP-gated SSO with JIT user provisioning
- **WordPress SSO** - JWT-based single sign-on with emergency access and zero-trust audit logging
- **Role-Based Access** - `admin` (Super-Admin), `sub-admin`, `creator`, `viewer`, plus the transient `yunohost_setup` role for SSO users pending TOTP setup
- **Brand-Scoped Access** - Users see only brands they have access to
- **Invitations** - Email-based team invitations via Resend
- **SSO Audit Log** - Tamper-evident audit trail for all SSO authentications

### Platform Administration
- **Platform Settings** - Global configuration via Payload global
- **Activity Log** - Track user actions across the platform
- **Thumbnail GC** - Garbage collect orphaned media thumbnails

## Technology Stack

### Core Framework
- **[Payload CMS](https://payloadcms.com/)** v3.68.5 - Headless CMS with admin UI
- **[Next.js](https://nextjs.org/)** v15.4.10 - React framework (App Router)
- **[React](https://react.dev/)** v19.2.1
- **[TypeScript](https://www.typescriptlang.org/)** v5.7.3

### Authentication
- **[better-auth](https://www.better-auth.com/)** v1.4.7 - Modern authentication (email/password, 2FA)
- **OIDC SSO (e.g. Pocket-ID)** - OIDC SSO via better-auth's `genericOAuth` plugin
- **WordPress SSO** - Custom JWT-based integration with audit logging

### Database & Storage
- **PostgreSQL** 16 (`postgres:16-alpine` in Docker Compose) - Primary database (via `@payloadcms/db-postgres` 3.68.5)
- **Sharp** v0.34.2 - High-performance image processing

### UI Components
- **[Radix UI](https://www.radix-ui.com/)** - Accessible component primitives
- **[Tailwind CSS](https://tailwindcss.com/)** v4.1.18 - Utility-first styling
- **[class-variance-authority](https://cva.style/)** - Component variants
- **[Tabler Icons](https://tabler.io/icons)** & **[Lucide Icons](https://lucide.dev/)** - Icon libraries
- **[cmdk](https://cmdk.paco.me/)** v1.1.1 - Command palette
- **[Sonner](https://sonner.emilkowal.ski/)** - Toast notifications
- **[@dnd-kit](https://dndkit.com/)** - Drag and drop

### Canvas Editor
- **[Fabric.js](http://fabricjs.com/)** v6.9.1 - HTML5 canvas library
- **[@timohausmann/quadtree-ts](https://github.com/timohausmann/quadtree-ts)** - Spatial indexing for snap guides
- **[jsPDF](https://github.com/parallax/jsPDF)** v4.2.1 - PDF export

### PWA / Offline
- **[Serwist](https://serwist.pages.dev/)** v9.4.2 - Service worker and PWA tooling
- **[idb](https://github.com/jakearchibald/idb)** v8.0.3 - IndexedDB wrapper

### Other Libraries
- **[next-intl](https://next-intl-docs.vercel.app/)** v4.6.1 - Internationalization (de/en)
- **[Fuse.js](https://fusejs.io/)** v7.1.0 - Fuzzy search
- **[Zod](https://zod.dev/)** v4.3.6 - Schema validation
- **[Resend](https://resend.com/)** v6.12.0 - Transactional email
- **[rate-limiter-flexible](https://github.com/animir/node-rate-limiter-flexible)** - API rate limiting
- **[qrcode.react](https://github.com/zpao/qrcode.react)** - QR code generation

### Testing
- **[Vitest](https://vitest.dev/)** v3.2.3 - Integration tests
- **[Playwright](https://playwright.dev/)** v1.56.1 - End-to-end tests
- **[Testing Library](https://testing-library.com/)** - React component tests

## Getting Started

### Prerequisites

- **Node.js** v18.20.2+ or v20.9.0+
- **pnpm** v9+ or v10+
- **PostgreSQL** database

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/Arbeitr/Brand-Platform.git
   cd Brand-Platform
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```

   Edit `.env` and configure:
   ```env
   DATABASE_URI=postgresql://user:password@localhost:5432/brand_platform
   PAYLOAD_SECRET=your-secret-key-here
   ```

   > **Note:** Generate a secure `PAYLOAD_SECRET` with: `openssl rand -base64 32`

4. **Start development server**
   ```bash
   pnpm dev
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Admin Panel: http://localhost:3000/admin

6. **Create your first admin user**
   - Navigate to the admin panel and follow the on-screen instructions.

7. **Seed the database** (optional)
   ```bash
   pnpm seed          # General sample data
   pnpm seed:qupils   # QuPiLs test brand data
   ```

### Docker Setup (Optional)

For containerized PostgreSQL:

```bash
docker-compose up -d
```

Update `.env`:
```env
DATABASE_URI=postgresql://postgres:postgres@localhost:5432/brand_platform
```

## Project Structure

```
src/
├── app/
│   ├── (frontend)/          # Public-facing Next.js routes
│   │   ├── page.tsx         # Homepage
│   │   ├── dashboard/       # User dashboard
│   │   ├── templates/       # Template browser and editor
│   │   ├── template-builder/ # Canvas editor
│   │   ├── brand/           # Brand portal
│   │   ├── assets/          # Downloadable assets
│   │   ├── my-creations/    # User workspace
│   │   ├── settings/        # User settings
│   │   ├── auth/            # Auth callback pages
│   │   ├── login/           # Login page
│   │   ├── register/        # Registration page
│   │   └── ~offline/        # Offline fallback page
│   ├── (payload)/           # Payload admin panel routes
│   └── api/                 # Custom API endpoints
│       ├── auth/            # better-auth endpoints
│       ├── brands/          # Brand data API
│       ├── health/          # Health check
│       ├── invitations/     # Invitation management
│       ├── offline-bundle/  # Offline data bundle
│       ├── user-creations/  # User creations API
│       ├── v1/              # Public REST API v1
│       ├── wordpress-sso/   # WordPress SSO handler
│       ├── wordpress-telemetry/ # WordPress telemetry
│       └── yunohost-sso/    # OIDC SSO handler
├── collections/             # Payload collection configs
│   ├── Users.ts             # User authentication
│   ├── Media.ts             # File uploads
│   ├── Brands.ts            # Brand identity (public/unlisted/private)
│   ├── ColorPalettes.ts     # Color schemes
│   ├── TypographySpecs.ts   # Typography definitions
│   ├── LogoSets.ts          # Logo assets
│   ├── IconographyGuidelines.ts  # Icon library rules
│   ├── ImageryGuidelines.ts      # Photography/illustration guidelines
│   ├── LayoutSystems.ts     # Grid and spacing systems
│   ├── ComponentLibraries.ts     # Branded component libraries
│   ├── Moodboards.ts        # Visual inspiration boards
│   ├── Guidelines.ts        # Rich text brand docs
│   ├── Templates.ts         # Marketing templates with canvas data
│   ├── UserCreations.ts     # User-generated content
│   ├── DownloadableAssets.ts     # Brand asset downloads
│   ├── Invitations.ts       # Team invitations
│   ├── ActivityLog.ts       # User action tracking
│   └── SsoAuditLog.ts       # SSO authentication audit trail
├── globals/
│   └── PlatformSettings.ts  # Global platform configuration
├── components/              # React components
│   ├── ui/                  # Reusable UI primitives (Radix UI)
│   ├── layout/              # Header, Footer, Sidebar, Nav
│   ├── brand/               # Brand display components
│   ├── template-builder/    # Canvas editor components
│   ├── admin/               # Payload admin customizations
│   ├── assets/              # Asset browser components
│   └── search/              # Search and command palette
├── lib/
│   ├── auth.ts              # better-auth server config
│   ├── auth-client.ts       # better-auth client
│   ├── access/              # Brand-scoped access control helpers
│   ├── canvas/              # Canvas serialization + snapping system
│   ├── hooks/               # React hooks (useCanvasHistory, etc.)
│   ├── offline/             # PWA offline support (IDB, sync, cache)
│   └── utils/               # Utility helpers
├── i18n/                    # next-intl config (de/en)
├── payload.config.ts        # Payload CMS configuration
└── payload-types.ts         # Generated TypeScript types
├── migrations/              # Database migrations
messages/
├── de.json                  # German translations
└── en.json                  # English translations
docs/                        # Comprehensive documentation
tests/
├── int/                     # Vitest integration tests
└── e2e/                     # Playwright E2E tests
public/
├── sw.js                    # Service worker entry
├── manifest.json            # PWA manifest
└── icons/                   # PWA icons
wordpress/                   # WordPress integration plugins
├── brand-platform-sso/      # JWT SSO plugin
├── brand-platform-dashboard-widget/  # WP admin dashboard widget
└── brand-platform-user-menu/         # WP user menu integration
deploy/                      # Deployment configuration
├── cloud-init.yml           # App server cloud-init
├── wordpress-cloud-init.yml # WordPress server cloud-init
└── yunohost-cloud-init.yml  # YunoHost server cloud-init
```

## Collections Overview

| Collection | Purpose |
|---|---|
| **Users** | Auth-enabled users with roles (admin, sub-admin, creator, viewer, yunohost_setup) |
| **Media** | File uploads with image optimization |
| **Brands** | Brand identity with access levels (public/unlisted/private) |
| **ColorPalettes** | Brand color schemes with WCAG info |
| **TypographySpecs** | Font families, sizes, line heights |
| **LogoSets** | Primary, secondary, icon, and logomark variants |
| **IconographyGuidelines** | Icon library style and usage rules |
| **ImageryGuidelines** | Photography and illustration guidance |
| **LayoutSystems** | Grid systems and spacing rules |
| **ComponentLibraries** | Reusable branded components |
| **Moodboards** | Visual inspiration boards |
| **Guidelines** | Rich text brand documentation |
| **Templates** | Canvas-based marketing templates |
| **UserCreations** | User-generated content from templates |
| **DownloadableAssets** | Organized brand asset downloads |
| **Invitations** | Email-based team invitations |
| **ActivityLog** | User action audit trail |
| **SsoAuditLog** | SSO authentication audit trail |

## Available Scripts

```bash
# Development
pnpm dev                   # Start development server
pnpm devsafe               # Clean .next cache and start dev

# Building
pnpm build                 # Production build
pnpm start                 # Start production server

# Code Quality
pnpm lint                  # ESLint
pnpm generate:types        # Regenerate payload-types.ts after schema changes
pnpm generate:importmap    # Regenerate importMap after admin component changes
pnpm generate:pwa-icons    # Generate PWA icons from source SVG

# Testing
pnpm test                  # Run all tests
pnpm test:int              # Vitest integration tests
pnpm test:e2e              # Playwright E2E tests (requires running server)

# Database
pnpm seed                  # Seed with sample data
pnpm seed:qupils           # Seed QuPiLs test brand data
pnpm payload               # Access Payload CLI

# Maintenance
pnpm gc:thumbnails         # Garbage collect orphaned thumbnail media
pnpm test:email            # Send a test email via Resend
```

## Testing

### Integration Tests (Vitest)
```bash
pnpm test:int
```
Tests collection schemas, hooks, access control, and business logic.

### End-to-End Tests (Playwright)
```bash
pnpm test:e2e
```
Tests user workflows, template editing, and cross-browser compatibility. Requires a running server.

### Configuration
- Integration: `vitest.config.mts`
- E2E: `playwright.config.ts`
- Setup: `vitest.setup.ts`

## Deployment

### Production Build

```bash
pnpm build
pnpm start
```

### Docker

```bash
docker build -t brand-platform .
docker run -p 3000:3000 --env-file .env brand-platform
```

### YunoHost / Self-Hosted

Cloud-init scripts for automated server provisioning are in `deploy/`:
- `cloud-init.yml` — Application server
- `yunohost-cloud-init.yml` — YunoHost server hosting Pocket-ID (OIDC SSO provider)
- `wordpress-cloud-init.yml` — WordPress integration server

See [deployment docs](./docs/deployment.md) for full instructions and [YunoHost deployment](./docs/yunohost-deployment.md) for the YunoHost + Pocket-ID OIDC variant.

### Required Environment Variables

```env
DATABASE_URI=postgresql://user:password@host:5432/database
PAYLOAD_SECRET=your-production-secret
NODE_ENV=production
```

See [environment variables reference](./docs/environment-variables.md) for all options.

## Documentation

Full documentation is in [`docs/`](./docs):

| File | Description |
|---|---|
| [architecture.md](./docs/architecture.md) | System design, data flow, authentication |
| [collections.md](./docs/collections.md) | All collections, relationships, access patterns |
| [authentication.md](./docs/authentication.md) | Dual auth, WordPress SSO, 2FA, roles |
| [template-system.md](./docs/template-system.md) | Canvas editor, constraints, formats |
| [offline-mode.md](./docs/offline-mode.md) | Service workers, caching, background sync |
| [ui-components.md](./docs/ui-components.md) | Design system, Radix UI, Tailwind patterns |
| [api-reference.md](./docs/api-reference.md) | REST endpoints |
| [wordpress-sso.md](./docs/wordpress-sso.md) | WordPress SSO integration |
| [wordpress-plugins.md](./docs/wordpress-plugins.md) | WordPress plugins (SSO, dashboard widget, user menu): internals & security |
| [yunohost-deployment.md](./docs/yunohost-deployment.md) | YunoHost + Pocket-ID OIDC deployment, TOTP gate |
| [admin-ui.md](./docs/admin-ui.md) | Admin interface guide |
| [development.md](./docs/development.md) | Workflow, best practices, debugging |
| [deployment.md](./docs/deployment.md) | Production deployment guide |
| [environment-variables.md](./docs/environment-variables.md) | Configuration reference |
| [quick-reference.md](./docs/quick-reference.md) | Common tasks cheat sheet |

## License

MIT

## Contributing

Contributions are welcome! Please open an [issue](https://github.com/Arbeitr/Brand-Platform/issues) or submit a Pull Request.
