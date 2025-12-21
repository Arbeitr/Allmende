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
- **Color Palettes** - Define and enforce brand color schemes across templates
- **Typography Specs** - Manage approved fonts and typography guidelines
- **Logo Sets** - Organize primary, secondary, icon, and logomark versions
- **Brand Guidelines** - Rich text guidelines with searchable documentation

### Template System
- **Pre-built Templates** - Ready-to-use designs for common marketing needs
- **Editable Elements** - Fine-grained control over what users can edit in each template
- **Brand Constraints** - Enforce color palettes, fonts, and sizing restrictions
- **Category Organization** - Templates organized by type (social media, print, email, etc.)
- **Status Workflow** - Draft, published, and archived states for content management

### User Experience
- **Template Browser** - Search and filter templates by category, tags, and format
- **Visual Canvas Editor** - Intuitive editor for customizing templates
- **User Creations** - Track and manage user-generated content from templates
- **Quick Search** - Command palette (⌘K) for rapid template and guideline discovery

### Data Management
- **Import/Export** - Complete data migration in JSON format for backups and environment transfers
- **CLI Commands** - Easy command-line tools for data operations
- **API Endpoints** - RESTful API for programmatic data migration
- **Multiple Import Modes** - Create, update, or upsert modes for flexible data handling

## 🛠️ Technology Stack

### Core Framework
- **[Payload CMS](https://payloadcms.com/)** v3.68.5 - Headless CMS with powerful admin UI
- **[Next.js](https://nextjs.org/)** v15.4.10 - React framework for production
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

# Data Management
pnpm export-data      # Export all data to JSON
pnpm import-data <file.json>  # Import data from JSON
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

### Data Import/Export

For complete data migration, backup, and restore operations:

```bash
# Export all data
pnpm export-data

# Import data
pnpm import-data <file.json> [mode]
```

See [docs/IMPORT-EXPORT.md](docs/IMPORT-EXPORT.md) for detailed documentation including:
- API endpoints (`/api/data-export`, `/api/data-import`)
- Import modes (create, update, upsert)
- Use cases and examples
- Troubleshooting guide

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
