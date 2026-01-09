# Brand Platform

A comprehensive brand management platform built with Payload CMS and Next.js for creating on-brand marketing materials with ease. This platform enables teams to maintain brand consistency across all marketing touchpoints through centralized brand guidelines, assets, and customizable templates.

## 🎯 Overview

Brand Platform provides a centralized hub for managing brand identity and creating marketing materials that stay on-brand. It features:

- **Brand Identity Management** - Centralized storage for logos, color palettes, typography specifications, and brand guidelines
- **Template Library** - Pre-configured marketing templates with editable elements and brand constraints
- **Visual Editor** - Canvas-based editor powered by Fabric.js for customizing templates
- **Access Control** - Role-based permissions (Admin, Editor, User) to control who can create and modify content
- **Multi-Format Support** - Templates for social media, print materials, presentations, emails, web banners, and more

## ✨ Key Features

### Brand Management
- **Brands Collection** - Store brand name, tagline, mission, values, and multiple logo variations
- **Color Palettes** - Define and enforce brand color schemes with accessibility info (WCAG compliance)
- **Typography Specs** - Manage approved fonts, weights, and type scales
- **Logo Sets** - Organize primary, secondary, icon, and logomark variations with usage guidelines
- **Brand Guidelines** - Rich text documentation with searchable content

### Template System
- **Visual Canvas Editor** - Fabric.js-powered editor with smart alignment guides and snap-to-grid
- **Editable Elements** - Granular permissions (edit content, move, resize, rotate, change colors/fonts)
- **Brand Constraints** - Enforce color palettes, typography specs, character limits, and aspect ratios
- **Locked Elements** - Protect critical brand elements (logos, legal text) from modification
- **Format Presets** - Instagram posts/stories, LinkedIn, A4, business cards, web banners, and more
- **Undo/Redo** - Full history tracking with `use-undo` and `fabric-history`
- **Status Workflow** - Draft and published states with version control

### Offline Support
- **Service Worker** - Cache static assets and API responses for offline access
- **IndexedDB Storage** - Store brands, templates, and user creations locally
- **Background Sync** - Queue actions when offline, sync automatically when reconnected
- **Offline Indicator** - Visual feedback and cached brand list

### User Experience
- **Template Browser** - Search, filter by category/tags/format, responsive grid layout
- **Command Palette** - Quick search (⌘K/Ctrl+K) for templates and guidelines
- **User Creations** - Personal workspace for template customizations with export options
- **Responsive Design** - Mobile-first UI that works on all devices
- **Dark Mode** - Full dark mode support across the platform

### Authentication & Access Control
- **better-auth** - Modern authentication library with email/password
- **Role-Based Access** - Admin, Creator, and Viewer roles with granular permissions
- **WordPress SSO** - JWT-based single sign-on integration
- **Session Management** - Secure session handling with cookie-based auth

## 🛠️ Technology Stack

### Core Framework
- **[Payload CMS](https://payloadcms.com/)** v3.68.5 - Headless CMS with powerful admin UI
- **[Next.js](https://nextjs.org/)** v15.4.10 - React framework for production
- **[fabric-history](https://github.com/lyzerk/fabric-history)** v2.0.0 - Canvas history tracking
- **[use-undo](https://github.com/homerchen19/use-undo)** v1.1.1 - React undo/redo state management
- **[throttle-debounce](https://github.com/niksy/throttle-debounce)** v5.0.2 - Performance optimization

### Authentication
- **[better-auth](https://www.better-auth.com/)** v1.2.1 - Modern authentication system
- Custom WordPress SSO integration with JWT tokens

### Offline Support
- **Service Workers** - PWA capabilities with offline caching
- **[idb](https://github.com/jakearchibald/idb)** - IndexedDB wrapper for local storage
- **[React](https://react.dev/)** v19.2.1 - UI library
- **[TypeScript](https://www.typescriptlang.org/)** v5.7.3 - Type safety

### Database & Storage
- **PostgreSQL** - Primary database (via @payloadcms/db-postgres)
- **Sharp** - High-performance image processing

### UI Components
- **[Radix UI](https://www.radix-ui.com/)** - Accessible component primitives
- **[Tailwind CSS](https://tailwindcss.com/)** v4.1.18 - Utility-first styling
- **[Lucide Icons](https://lucide.dev/)** & [Tabler Icons](https://tabler.io/icons) - Icon libraries
- **[cmdk](https://cmdk.paco.me/)** - Command palette interface

### Canvas Editor
- **[Fabric.js](http://fabricjs.com/)** v6.9.1 - HTML5 canvas library for template editing

### Testing
- **[Vitest](https://vitest.dev/)** v3.2.3 - Unit and integration testing
- **[Playwright](https://playwright.dev/)** v1.56.1 - End-to-end testing
- **[Testing Library](https://testing-library.com/)** - React component testing

## 🚀 Getting Started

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

   Edi

   The application will be available at:
   - **Frontend**: http://localhost:3000
   - **Payload Admin**: http://localhost:3000/admin

5. **Seed the database** (optional)
   ```bash
   pnpm seed
   ```

   Creates sample brands, templates, color palettes, and typography specs for testing.

### Default Credentials

After seeding, login with:
- **Email**: `admin@example.com`
- **Password**: `admin123`

## 📚 Documentation

Comprehensive documentation is available in the [`docs/`](./docs) directory:

### Core Documentation
- [**Architecture Overview**](./docs/architecture.md) - System design, data flow, and authentication
- [**Collections**](./docs/collections.md) - Payload CMS collections, relationships, and access patterns
- [**Authentication**](./docs/authentication.md) - better-auth setup, roles, and configuration
- [**Environment Variables**](./docs/environment-variables.md) - Configuration reference

### Features
- [**Template System**](./docs/template-system.md) - Canvas editor, constraints, permissions, and formats
- [**Offline Mode**](./docs/offline-mode.md) - Service workers, caching strategies, and background sync
- [**UI Components**](./docs/ui-components.md) - Design system, Radix UI, Tailwind patterns

### Administration
- [**Development Guide**](./docs/development.md) - Workflow, best practices, and debugging
- [**Admin UI**](./docs/admin-ui.md) - Frontend admin interface and user management
- [**WordPress SSO**](./docs/wordpress-sso.md) - Single sign-on integration
- [**API Reference**](./docs/api-reference.md) - REST and GraphQL endpoints

## 🏗️ Project Structure

```
Brand-Platform/
├── src/
│   ├── app/
│   │   ├── (frontend)/          # Public-facing pages
│   │   │   ├── brand/[slug]/    # Brand portal
│   │   │   ├── templates/       # Template browser & editor
│   │   │   ├── my-creations/    # User workspace
│   │   │   └── ~offline/        # Offline fallback page
│   │   ├── (payload)/           # Payload admin panel
│   │   └── api/                 # Custom API routes
│   ├── collections/             # 13 Payload collections
│   ├── components/
│   │   ├── ui/                  # Base components (Radix UI)
│   │   ├── layout/              # Header, Footer, Sidebar
│   │   ├── brand/               # Brand display components
│   │   ├── template-builder/   # Canvas editor components
│   │   └── admin/               # Payload admin components
│   ├── lib/
│   │   ├── auth.ts              # better-auth server config
│   │   ├── auth-client.ts       # better-auth client
│   │   ├── canvas-guides.ts     # Alignment & snap-to-grid
│   │   ├── utils.ts             # Utility functions
│   │   └── offline/             # Offline support utilities
│   └── migrations/              # Database migrations
├── docs/                        # Comprehensive documentation
├── tests/
│   ├── int/                     # Vitest integration tests
│   └── e2e/                     # Playwright E2E tests
├── public/
│   ├── sw.js                    # Service worker
│   └── manifest.json            # PWA manifest
└── wordpress/                   # WordPress SSO plugin
```t `.env` and configure:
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
   - Navigate to the admin panel
   - Follow the on-screen instructions to create an admin account

### Docker Setup (Optional)

For containerized PostgreSQL:

1. **Start PostgreSQL with Docker Compose**
   ```bash
   docker-compose up -d
   ```

2. **Update `.env`**
   ```env
   DATABASE_URI=postgresql://postgres:postgres@localhost:5432/brand_platform
   ```

3. **Run development server**
   ```bash
   pnpm dev
   ```

## 📁 Project Structure

```
src/
├── app/
│   ├── (frontend)/          # Public-facing Next.js routes
│   │   ├── page.tsx         # Homepage
│   │   ├── templates/       # Template browser and editor
│   │   ├── brand/           # Brand guidelines viewer
│   │   └── assets/          # Asset downloads
│   ├── (payload)/           # Payload admin panel routes
│   ├── api/                 # Custom API endpoints
│   └── my-route/            # Additional custom routes
├── collections/             # Payload collection configurations
│   ├── Users.ts             # User authentication
│   ├── Media.ts             # File uploads
│   ├── Brands.ts            # Brand identity
│   ├── ColorPalettes.ts     # Color schemes
│   ├── TypographySpecs.ts   # Typography settings
│   ├── LogoSets.ts          # Logo assets
│   ├── Templates.ts         # Marketing templates
│   ├── Guidelines.ts        # Brand guidelines
│   └── UserCreations.ts     # User-generated content
├── components/              # React components
│   ├── ui/                  # Reusable UI components
│   └── ...                  # Feature-specific components
├── lib/                     # Utility functions and helpers
├── payload.config.ts        # Payload CMS configuration
└── payload-types.ts         # Generated TypeScript types
```

## 📦 Collections Overview

### Core Collections

- **Users** - Authentication-enabled users with role-based access (admin, editor, user)
- **Media** - Upload management with image optimization and variants
- **Brands** - Core brand identity including logos, mission, values
- **ColorPalettes** - Brand color schemes with hex codes and usage guidelines
- **TypographySpecs** - Typography definitions with font families, sizes, and line heights
- **LogoSets** - Organized logo assets (primary, secondary, icon, logomark)
- **Guidelines** - Rich text brand guidelines with categories and search
- **Templates** - Marketing templates with canvas data and edit permissions
- **UserCreations** - User-generated content based on templates

### Access Control

The platform implements role-based access control:

- **Admin** - Full access to create, read, update, and delete all content
- **Editor** - Can create and modify templates and guidelines
- **User** - Can read published content and create personal content from templates

## 🧪 Development

### Available Scripts

```bash
# Development
pnpm dev              # Start development server
pnpm devsafe          # Clean build and start dev server

# Building
pnpm build            # Build for production
pnpm start            # Start production server

# Code Quality
pnpm lint             # Run ESLint
pnpm generate:types   # Generate TypeScript types from collections
pnpm generate:importmap  # Generate component import map

# Testing
pnpm test             # Run all tests
pnpm test:int         # Run integration tests (Vitest)
pnpm test:e2e         # Run end-to-end tests (Playwright)

# Database
pnpm seed             # Seed database with sample data
pnpm payload          # Access Payload CLI
```

### Type Generation

After modifying collections, regenerate TypeScript types:

```bash
pnpm generate:types
```

This updates `src/payload-types.ts` with the latest collection schemas.

### Seeding Data

Populate the database with sample brand data:

```bash
pnpm seed
```

## 🧪 Testing

The project includes comprehensive test coverage:

### Integration Tests (Vitest)
```bash
pnpm test:int
```

Tests collection schemas, hooks, access control, and business logic.

### End-to-End Tests (Playwright)
```bash
pnpm test:e2e
```

Tests user workflows, template editing, and cross-browser compatibility.

### Test Configuration
- Integration: `vitest.config.mts`
- E2E: `playwright.config.ts`
- Setup: `vitest.setup.ts`

## 🚢 Deployment

### Production Build

```bash
pnpm build
pnpm start
```

### Environment Variables

Required for production:

```env
DATABASE_URI=postgresql://user:password@host:5432/database
PAYLOAD_SECRET=your-production-secret
NODE_ENV=production
```

### Docker Deployment

Build and run with Docker:

```bash
docker build -t brand-platform .
docker run -p 3000:3000 --env-file .env brand-platform
```

### Platform Recommendations

This application can be deployed to:
- **Vercel** - Optimal for Next.js applications
- **Railway** - Easy PostgreSQL + app deployment
- **Fly.io** - Global edge deployment
- **DigitalOcean** - App Platform or Droplets
- **AWS** - ECS, Elastic Beanstalk, or Amplify

## 📝 License

MIT

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📞 Support

For issues or questions:
- Open an [issue](https://github.com/Arbeitr/Brand-Platform/issues)
- Check [Payload CMS documentation](https://payloadcms.com/docs)
- Join [Payload Discord](https://discord.com/invite/payload) for framework support
