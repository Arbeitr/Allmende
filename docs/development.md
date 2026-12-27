# Development Guide

Guidelines and best practices for developing the Brand Platform.

## Getting Started

### Prerequisites

- Node.js 20.19+ (22 recommended, as in the `Dockerfile`) and pnpm 9 or 10
- PostgreSQL 16 (as in `docker-compose.yml`)
- Git

### Initial Setup

```bash
# Clone repository
git clone <repository-url>
cd Brand-Platform

# Install dependencies
pnpm install

# Activate git hooks (runs migrate:check automatically on collection changes)
git config core.hooksPath .githooks

# Setup environment
cp .env.example .env.local
# Edit .env.local with your database credentials

# Start PostgreSQL (if using Docker)
docker-compose up -d postgres

# Run migrations
pnpm dev # Payload auto-creates tables

# Seed database
pnpm seed

# Start development server
pnpm dev
```

`pnpm seed` creates the dev admin `admin@example.com` with a random password that is printed once. Set `SEED_ADMIN_PASSWORD` to choose the password; on an existing admin it resets the password and disables 2FA. Without it, an existing admin is left unchanged. Both seed scripts refuse to run with `NODE_ENV=production` unless `--allow-production` or `SEED_ALLOW_PRODUCTION=1` is given.

### Project Scripts

| Script | Description |
|--------|-------------|
| `pnpm dev` | Start development server (localhost:3000) |
| `pnpm devsafe` | Clean `.next` cache and start dev server |
| `pnpm build` | Build for production |
| `pnpm start` | Run production build |
| `pnpm generate:types` | Regenerate Payload types after schema changes |
| `pnpm generate:importmap` | Regenerate importMap after admin component changes |
| `pnpm generate:pwa-icons` | Generate PWA icons from source SVG |
| `pnpm migrate:check` | Check schema sync; creates migration if out of sync |
| `pnpm migrate:create` | Manually create a new Payload migration |
| `pnpm seed` | Populate database with sample data |
| `pnpm seed:gruenhof` | Add the fictional demo brand "Grünhof" to the database |
| `pnpm screenshots` | Regenerate the README screenshots and video assets |
| `pnpm sanitize:svgs` | Sanitize existing uploaded SVGs in place (`--dry-run` supported) |
| `pnpm gc:thumbnails` | Garbage collect orphaned thumbnail media |
| `pnpm gc:media-variants` | Remove orphaned/expired resized-image variants (`--dry-run` supported) |
| `pnpm test` | Run integration + E2E tests |
| `pnpm test:int` | Run Vitest integration tests |
| `pnpm test:e2e` | Run Playwright E2E tests |
| `pnpm lint` | Run ESLint |
| `pnpm type-check` | TypeScript type checking (`tsc --noEmit`) |

### Screenshots and Video Assets

`pnpm screenshots` rebuilds the README images from a fictional demo brand (`scripts/gruenhof/`, captured by `scripts/screenshots/`). It builds the app from a temporary copy of the checkout with its own PostgreSQL cluster and a minimal environment, so your database, `.env` files, `media/` and `.next/` are not used or changed, and no email or SSO service is contacted.

- **Output:** framed WebP images (under 200 KB) in `docs/images/`, and assets for a product video (swatch, logo, type and UI cutouts, 3840×2160 screens, brand export ZIP, `manifest.json`) in `video-assets/`. That folder is gitignored; do not commit it.
- **Requirements:** PostgreSQL server binaries (`initdb`, `pg_ctl`; set `PG_BIN` if they are not found), `pnpm exec playwright install chromium`, network access to Google Fonts, and port 3100 (`SCREENSHOTS_PORT` to change it). On a Linux release Playwright does not support yet, prefix both commands with `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE=ubuntu24.04-x64`.
- **Iterating:** `pnpm screenshots --serve` keeps the built app running and prints a `--capture` command that repeats only the captures.
- **Photos:** see [`scripts/gruenhof/photos/`](../scripts/gruenhof/photos/README.md) to replace the drawn illustrations.

## Development Workflow

### 0. Git Workflow

Branch from `dev` as `<prefix>/<kebab-description>` (`feature/`, `fix/`, `docs/`, `chore/`, `ci/`, `refactor/`, `test/`, `agents/`) and open a PR into `dev`. Only the maintainer commits to and merges `main`/`dev`. Details: [CONTRIBUTING.md](../CONTRIBUTING.md).

### 1. Type Safety

Always validate TypeScript after making changes:

```bash
pnpm type-check
```

**When to regenerate types:**

- After modifying Payload collection configs
- After adding/changing fields
- After modifying globals

```bash
pnpm generate:types
```

### 2. Working with Collections

#### Creating a New Collection

```typescript
// src/collections/MyCollection.ts
import type { CollectionConfig } from 'payload'

export const MyCollection: CollectionConfig = {
  slug: 'my-collection',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'status', 'createdAt'],
  },
  access: {
    read: () => true,
    create: ({ req }) => Boolean(req.user),
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
}
```

Register in `payload.config.ts`:

```typescript
import { MyCollection } from './collections/MyCollection'

export default buildConfig({
  collections: [
    // ... existing collections
    MyCollection,
  ],
})
```

Then regenerate types:

```bash
pnpm generate:types
```

#### Database Migrations

The PostgreSQL adapter uses `push: false` — schema changes are **never** applied automatically. Every DB-affecting change requires a migration file committed alongside the code.

**After adding or modifying fields**, run:

```bash
# Requires local PostgreSQL running: docker compose up postgres -d
pnpm migrate:check
```

This runs `payload migrate:create` internally and then:
- **Schema changed** → keeps the new migration file, prints its path, exits 1. Review and commit `src/migrations/`.
- **Already in sync** → cleans up the empty file and exits 0.

The pre-commit git hook (activated during Initial Setup) runs this automatically whenever you stage files in `src/collections/` or `src/globals/`.

**What requires a migration:**
- Adding/removing/renaming data fields
- Adding new options to a `select` field (stored as PostgreSQL ENUMs)
- Changing a field's `type`
- Adding `index: true` or `unique: true`
- Adding/removing sub-fields in `array` or `blocks`

**What does NOT require a migration:**
- `label`, `admin.*`, `access`, `hooks`, `validate`, `defaultValue`
- `virtual` and `ui` field types

**Symptom of a missing migration**: Payload admin shows blank list views or "Something went wrong" on create.

#### Access Control Patterns

```typescript
// Admin only
const adminOnly = ({ req }) => req.user?.role === 'admin'

// Owner or admin
const ownerOrAdmin = ({ req }) => {
  if (!req.user) return false
  if (req.user.role === 'admin') return true
  return { createdBy: { equals: req.user.id } }
}

// Published or authenticated
const publishedOrAuth = ({ req }) => {
  if (req.user) return true
  return { _status: { equals: 'published' } }
}
```

### 3. Working with Components

#### Creating Custom Admin Components

Admin components use **Server Components by default**:

```typescript
// src/components/admin/MyServerComponent.tsx
import type { Payload } from 'payload'

interface Props {
  payload: Payload
}

async function MyServerComponent({ payload }: Props) {
  const data = await payload.find({ collection: 'posts' })
  return <div>{data.totalDocs} posts</div>
}

export default MyServerComponent
```

For **Client Components**, add `'use client'` directive:

```typescript
// src/components/admin/MyClientComponent.tsx
'use client'

import { useState } from 'react'
import { useAuth, useDocumentInfo } from '@payloadcms/ui'

export function MyClientComponent() {
  const [count, setCount] = useState(0)
  const { user } = useAuth()
  const { id, collection } = useDocumentInfo()

  return <button onClick={() => setCount(count + 1)}>Click {count}</button>
}

export default MyClientComponent
```

Register component in collection:

```typescript
{
  slug: 'posts',
  admin: {
    components: {
      edit: {
        PreviewButton: '/components/admin/MyServerComponent',
      },
    },
  },
}
```

**Important:** After creating/modifying admin components:

```bash
pnpm generate:importmap
```

### 4. API Development

#### Custom Endpoints

```typescript
// src/collections/MyCollection.ts
import type { CollectionConfig } from 'payload'

export const MyCollection: CollectionConfig = {
  slug: 'my-collection',
  endpoints: [
    {
      path: '/custom-action',
      method: 'post',
      handler: async (req) => {
        if (!req.user) {
          return Response.json({ error: 'Unauthorized' }, { status: 401 })
        }

        // Use req.payload for database operations
        const result = await req.payload.create({
          collection: 'my-collection',
          data: req.json,
        })

        return Response.json(result)
      },
    },
  ],
}
```

#### Next.js API Routes

```typescript
// src/app/api/custom/route.ts
import { getPayload } from 'payload'
import config from '@payload-config'
import { NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  const payload = await getPayload({ config })

  const data = await payload.find({
    collection: 'posts',
    limit: 10,
  })

  return Response.json(data)
}
```

### 5. Frontend Development

#### Server Components (Default)

```tsx
// src/app/(frontend)/brand/[slug]/page.tsx
import { getPayload } from 'payload'
import config from '@payload-config'

export default async function BrandPage({ params }: { params: { slug: string } }) {
  const payload = await getPayload({ config })

  const brand = await payload.find({
    collection: 'brands',
    where: { slug: { equals: params.slug } },
    depth: 2,
  })

  return <div>{brand.docs[0]?.name}</div>
}
```

#### Client Components

```tsx
// src/components/BrandSelector.tsx
'use client'

import { useState, useEffect } from 'react'

export function BrandSelector() {
  const [brands, setBrands] = useState([])

  useEffect(() => {
    fetch('/api/brands')
      .then((res) => res.json())
      .then((data) => setBrands(data.docs))
  }, [])

  return (
    <select>
      {brands.map((brand) => (
        <option key={brand.id} value={brand.id}>
          {brand.name}
        </option>
      ))}
    </select>
  )
}
```

### 6. Template Development

#### Creating Template Presets

```typescript
// src/lib/template-presets.ts
export const TEMPLATE_PRESETS = {
  'instagram-post': {
    width: 1080,
    height: 1080,
    dpi: 72,
    name: 'Instagram Post',
  },
  'instagram-story': {
    width: 1080,
    height: 1920,
    dpi: 72,
    name: 'Instagram Story',
  },
  // ... more presets
}
```

#### Canvas Initialization

```typescript
import { Canvas } from 'fabric'

const canvas = new Canvas(canvasRef.current, {
  width: 1080,
  height: 1080,
  backgroundColor: '#ffffff',
  preserveObjectStacking: true,
})

// Load template
await canvas.loadFromJSON(template.canvasData)

// Apply constraints
template.editableElements.forEach(({ elementId, permissions }) => {
  const obj = canvas.getObjects().find((o) => o.name === elementId)

  if (!permissions.canMove) {
    obj.set({ lockMovementX: true, lockMovementY: true })
  }

  if (!permissions.canResize) {
    obj.set({ lockScalingX: true, lockScalingY: true })
  }
})
```

## Continuous Integration

`.github/workflows/ci.yml` runs on every pull request and push to `main`: lint, `tsc --noEmit`, integration tests, `pnpm migrate:check` (ephemeral Postgres; with `CI=true` it fails if the DB is unreachable), generated-file drift (`generate:types`/`generate:importmap` + `git diff --exit-code`), `pnpm audit`, `docker build`, ShellCheck, `php -l` and WordPress zip checksum verification. Mark these jobs as required status checks on `main` so `deploy/setup.sh --update` only pulls verified code. `.githooks/pre-commit` remains optional local feedback.

## Testing

### Integration Tests (Vitest)

```typescript
// tests/int/api.int.spec.ts
import { describe, it, expect, beforeAll } from 'vitest'
import { getPayload } from 'payload'
import config from '@payload-config'

describe('API Integration', () => {
  let payload

  beforeAll(async () => {
    payload = await getPayload({ config })
  })

  it('should fetch brands', async () => {
    const result = await payload.find({
      collection: 'brands',
      limit: 1,
    })

    expect(result.docs).toBeDefined()
    expect(result.totalDocs).toBeGreaterThan(0)
  })
})
```

Run tests:

```bash
pnpm test:int
```

### E2E Tests (Playwright)

```typescript
// tests/e2e/frontend.e2e.spec.ts
import { test, expect } from '@playwright/test'

test('homepage loads', async ({ page }) => {
  await page.goto('http://localhost:3000')
  await expect(page.locator('h1')).toContainText('Brand Platform')
})

test('user can view templates', async ({ page }) => {
  await page.goto('http://localhost:3000/templates')
  await expect(page.locator('[data-testid="template-card"]')).toHaveCount(10)
})
```

Run E2E tests:

```bash
# Start dev server first
pnpm dev

# In another terminal
pnpm test:e2e
```

## Database Migrations

### Creating Migrations

Payload auto-generates migrations when you modify collections:

```bash
# Make changes to collections
# Then run:
pnpm dev

# Payload will detect changes and prompt to create migration
# Or manually:
payload migrate:create
```

### Running Migrations

```bash
payload migrate
```

### Rolling Back

```bash
payload migrate:down
```

## Code Style

### ESLint Configuration

```javascript
// eslint.config.mjs
export default [
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
]
```

### Import Order

```typescript
// 1. React/Next.js
import React from 'react'
import { useEffect, useState } from 'react'
import Link from 'next/link'

// 2. External libraries
import { Canvas } from 'fabric'
import { toast } from 'sonner'

// 3. Internal utilities
import { cn } from '@/lib/utils'
import { getPayload } from 'payload'

// 4. Components
import { Button } from '@/components/ui/button'
import { Header } from '@/components/layout/Header'

// 5. Types
import type { Brand, Template } from '@/payload-types'

// 6. Styles
import './styles.css'
```

### Naming Conventions

| Item | Convention | Example |
|------|------------|---------|
| Components | PascalCase | `BrandSelector.tsx` |
| Hooks | camelCase with `use` prefix | `useBrandCache.ts` |
| Utilities | camelCase | `formatDate.ts` |
| Types | PascalCase | `type BrandData = ...` |
| Constants | SCREAMING_SNAKE_CASE | `const MAX_FILE_SIZE = ...` |
| Collections | PascalCase | `export const Brands: CollectionConfig` |

## Performance Optimization

### 1. Database Queries

```typescript
// ❌ Bad: Multiple queries
const brand = await payload.findByID({ collection: 'brands', id: brandId })
const palettes = await payload.find({
  collection: 'color-palettes',
  where: { brand: { equals: brandId } },
})

// ✅ Good: Single query with depth
const brand = await payload.findByID({
  collection: 'brands',
  id: brandId,
  depth: 2, // Populates relationships
})
// Access: brand.colorPalettes
```

### 2. Image Optimization

```tsx
// Use Next.js Image component
import Image from 'next/image'

<Image
  src={template.thumbnail?.url || ''}
  alt={template.name}
  width={400}
  height={300}
  placeholder="blur"
  blurDataURL={template.thumbnail?.sizes?.thumbnail?.url}
/>
```

### 3. Code Splitting

```tsx
// Lazy load heavy components
import dynamic from 'next/dynamic'

const TemplateEditor = dynamic(() => import('./TemplateEditor'), {
  ssr: false,
  loading: () => <div>Loading editor...</div>,
})
```

### 4. Memoization

```typescript
import { useMemo } from 'react'

const expensiveCalculation = useMemo(() => {
  return processData(largeDataset)
}, [largeDataset])
```

## Security Best Practices

1. **Always validate user input** on the server
2. **Use Payload's access control** - don't bypass with `overrideAccess: true` unless necessary
3. **Sanitize rich text** content before rendering
4. **Rate limit** API endpoints
5. **Validate file uploads** (type, size, content)
6. **Use environment variables** for secrets
7. **Enable CORS** only for trusted domains

## Debugging

### Payload Local API

```typescript
// Enable verbose logging
const result = await payload.find({
  collection: 'posts',
  where: { status: { equals: 'published' } },
  // Log the query
  req: {
    ...req,
    payload: {
      ...req.payload,
      logger: {
        info: console.log,
        error: console.error,
      },
    },
  },
})
```

### React Developer Tools

Install extensions:
- React Developer Tools
- Redux DevTools (if using Redux)

### Network Debugging

```typescript
// Log all fetch requests
if (process.env.NODE_ENV === 'development') {
  const originalFetch = global.fetch
  global.fetch = (...args) => {
    console.log('Fetch:', args[0])
    return originalFetch(...args)
  }
}
```

## Deployment

### Production Build

```bash
# Build
pnpm build

# Test production build locally
pnpm start
```

### Environment Variables

Ensure all required variables are set:

```bash
DATABASE_URI=postgresql://...
PAYLOAD_SECRET=...
BETTER_AUTH_SECRET=...
BETTER_AUTH_URL=https://yoursite.com
WORDPRESS_SSO_SECRET=...
```

### Database Backup

```bash
# Backup
pg_dump $DATABASE_URI > backup.sql

# Restore
psql $DATABASE_URI < backup.sql
```

## Troubleshooting

### Types Out of Sync

```bash
pnpm generate:types
pnpm type-check
```

### Import Map Issues

```bash
pnpm generate:importmap
```

### Database Connection Errors

Check PostgreSQL is running:

```bash
docker-compose ps postgres

# Restart if needed
docker-compose restart postgres
```

### Build Errors

Clear Next.js cache:

```bash
rm -rf .next
pnpm build
```

## Resources

- [Payload CMS Docs](https://payloadcms.com/docs)
- [Next.js 16 Docs](https://nextjs.org/docs)
- [Fabric.js Docs](http://fabricjs.com/docs/)
- [Radix UI Docs](https://www.radix-ui.com/primitives)
- [Tailwind CSS Docs](https://tailwindcss.com/docs)
- [better-auth Docs](https://www.better-auth.com/)

## Related Documentation

- [Collections](./collections.md) - Collection structure
- [Template System](./template-system.md) - Canvas editor
- [UI Components](./ui-components.md) - Component library
- [Architecture](./architecture.md) - System design
