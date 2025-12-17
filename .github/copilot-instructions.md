# Brand Platform - AI Coding Instructions

Brand management platform for creating on-brand marketing materials.

## Stack

- **Payload CMS 3.x** + **Next.js 15** (App Router) + **PostgreSQL**
- **Fabric.js** for canvas-based template editing
- **Radix UI** + **Tailwind CSS** + **class-variance-authority** for UI
- **better-auth** for frontend auth, **Payload auth** for admin/API

## Architecture

```
src/
├── app/(frontend)/     # Public pages (templates, brand portal, assets)
├── app/(payload)/      # Payload Admin panel (/admin)
├── app/api/            # Custom API routes
├── collections/        # 9 Payload collection configs
├── components/         # React components (ui/, layout/, brand/)
└── lib/                # auth.ts (better-auth), auth-client.ts, utils.ts
```

**Data flow**: Brands → ColorPalettes/TypographySpecs/LogoSets → Templates → UserCreations

## Key Commands

```bash
pnpm dev                # Start dev server
pnpm generate:types     # Regenerate payload-types.ts after schema changes
pnpm generate:importmap # Regenerate importMap after admin component changes
pnpm seed               # Populate database with sample data
pnpm test:int           # Vitest integration tests
pnpm test:e2e           # Playwright E2E tests (requires running server)
tsc --noEmit            # Type-check without building
```

## Detailed Instructions

Topic-specific guidance in `.github/instructions/`:

| File | Purpose |
|------|---------|
| `template-system.instructions.md` | Fabric.js canvas, editable/locked elements, constraints |
| `authentication.instructions.md` | Dual auth system (Payload + better-auth), roles |
| `collections.instructions.md` | All 9 collections, relationships, access patterns |
| `frontend-patterns.instructions.md` | Server/Client components, data fetching |
| `api-routes.instructions.md` | Custom API endpoints, auth checks |
| `ui-components.instructions.md` | Radix UI, CVA variants, Tabler icons |
| `testing.instructions.md` | Vitest + Playwright setup |

## Payload CMS Patterns

**Reference `AGENTS.md`** for comprehensive Payload patterns including:
- Security-critical: Local API access control, transaction safety, hook loops
- Collection/field configuration patterns
- Access control (collection-level, field-level, row-level)
- Hooks, queries, custom endpoints
- Component development (Server vs Client)

**Reference `.cursor/rules/`** for topic-specific Payload documentation.
