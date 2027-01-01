# Quick Reference

Quick reference for common tasks and patterns in the Brand Platform.

## Table of Contents

- [Common Commands](#common-commands)
- [Server Management](#server-management)
- [Payload Patterns](#payload-patterns)
- [Authentication](#authentication)
- [Template Editing](#template-editing)
- [Database Queries](#database-queries)
- [Component Patterns](#component-patterns)
- [Troubleshooting](#troubleshooting)

## Common Commands

```bash
# Development
pnpm dev                    # Start dev server
pnpm devsafe                # Clean .next cache and start dev server
pnpm build                  # Build for production
pnpm start                  # Run production build

# Code Quality
pnpm lint                   # Run ESLint
pnpm type-check             # TypeScript validation (tsc --noEmit)

# Payload
pnpm generate:types         # Regenerate types after schema changes
pnpm generate:importmap     # Regenerate admin component imports
pnpm generate:pwa-icons     # Generate PWA icons from source SVG

# Database
pnpm seed                   # Populate with sample data
pnpm seed:gruenhof          # Add the fictional demo brand "Grünhof"
pnpm sanitize:svgs         # Sanitize stored SVG uploads (--dry-run)
pnpm gc:thumbnails          # Garbage collect orphaned thumbnail media
pnpm gc:media-variants      # Remove orphaned/expired resized-image variants

# Testing
pnpm test:int               # Vitest integration tests
pnpm test:e2e               # Playwright E2E tests
```

## Server Management

```bash
# First deploy (from local machine)
scp .env deploy/setup.sh root@<server-ip>:/root/ && ssh root@<server-ip> bash /root/setup.sh

# Update (after first deploy)
ssh -t deploy@<server-ip> sudo bash /srv/brand-platform/deploy/setup.sh --update

# View live app logs
ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose logs -f app"

# Restart a service
ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose restart app"

# Check all service status
ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose ps"

# Database backup
ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose exec postgres pg_dump -U payload brand_platform" > backup-$(date +%Y%m%d).sql

# Connect to database
ssh deploy@<server-ip> "cd /srv/brand-platform && docker compose exec postgres psql -U payload brand_platform"
```

## Payload Patterns

### Access Control

```typescript
// Admin only
const adminOnly = ({ req }) => req.user?.role === 'admin'

// Creator or higher
const creatorOrHigher = ({ req }) => 
  ['admin', 'creator'].includes(req.user?.role)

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

### Project Access Control Functions

Defined in `src/lib/access/brand-access.ts`:

```typescript
// brandScopedRead — filters to brands accessible by the current user
// assetScopedRead — same, plus hides isPrivate items from viewer/anonymous
// mediaRead       — inherits brand accessLevel; no per-item field
// getAccessibleBrandIds(req) — cached list of accessible brand IDs

// Usage in asset collections (ColorPalettes, TypographySpecs, LogoSets, DownloadableAssets):
access: {
  read: assetScopedRead,
}
```

> **Critical** — In Server Components always pass both `user` AND `overrideAccess: false`.
> Omitting either silently runs the query with admin privileges:
>
> ```typescript
> // ❌ Runs as admin — access control bypassed
> const { docs } = await payload.find({ collection: 'color-palettes', where: ... })
>
> // ✅ Correct — enforces collection access control
> const user = (await payload.auth({ headers })).user ?? undefined
> const { docs } = await payload.find({
>   collection: 'color-palettes',
>   where: { brand: { equals: brandId } },
>   user,
>   overrideAccess: false,
> })
> ```

### Local API Operations

```typescript
import { getPayload } from 'payload'
import config from '@payload-config'

const payload = await getPayload({ config })

// Find documents
const result = await payload.find({
  collection: 'templates',
  where: {
    brand: { equals: brandId },
    _status: { equals: 'published' },
  },
  depth: 2,
  limit: 10,
  sort: '-createdAt',
})

// Find by ID
const doc = await payload.findByID({
  collection: 'templates',
  id: templateId,
  depth: 2,
})

// Create
const newDoc = await payload.create({
  collection: 'templates',
  data: {
    name: 'New Template',
    brand: brandId,
  },
})

// Update
await payload.update({
  collection: 'templates',
  id: templateId,
  data: { name: 'Updated Name' },
})

// Delete
await payload.delete({
  collection: 'templates',
  id: templateId,
})
```

### Custom Endpoints

```typescript
// In collection config
endpoints: [
  {
    path: '/custom-action',
    method: 'post',
    handler: async (req) => {
      if (!req.user) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 })
      }

      const data = await req.payload.create({
        collection: 'my-collection',
        data: req.json,
      })

      return Response.json(data)
    },
  },
]
```

## Authentication

### Server-Side (better-auth)

```typescript
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'

// Get session in Server Component
const session = await auth.api.getSession({ 
  headers: await headers() 
})

if (!session?.user) {
  redirect('/login')
}

const user = session.user // { id, email, name, role, ... }
```

### Client-Side

```typescript
'use client'
import { useSession, signIn, signOut } from '@/lib/auth-client'

function MyComponent() {
  const { data: session, isPending } = useSession()

  if (isPending) return <div>Loading...</div>
  if (!session) return <div>Not logged in</div>

  return (
    <div>
      <p>Hello {session.user.name}</p>
      <button onClick={() => signOut()}>Sign Out</button>
    </div>
  )
}
```

### Sign In/Up

```typescript
import { signIn, signUp } from '@/lib/auth-client'

// Sign in
const { data, error } = await signIn.email({
  email: 'user@example.com',
  password: 'password123',
})

// Sign up
const { data, error } = await signUp.email({
  name: 'John Doe',
  email: 'john@example.com',
  password: 'securePassword123',
})
```

### Two-Factor Authentication

```typescript
import { twoFactor } from '@/lib/auth-client'

// Enable 2FA (returns QR code URI)
const { data } = await twoFactor.enable()

// Verify TOTP code
await twoFactor.verifyTotp({ code: '123456' })
```

### Key API Endpoints

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/api/auth/payload-bridge` | GET | Session + admin | Create Payload session |
| `/api/auth/wordpress-token` | POST | Session | Generate WordPress SSO JWT |
| `/api/auth/emergency-credentials` | POST | Session | Generate emergency access |
| `/api/health` | GET | None | Liveness check (no DB) |
| `/api/health/ready` | GET | None | Readiness check (incl. DB) |
| `/api/offline-bundle?brand=slug` | GET | None | Offline brand bundle |
| `/api/v1/templates` | POST | Payload + admin/creator | Create template |
| `/api/v1/templates/:id` | GET/PATCH/DELETE | Payload | Template CRUD |
| `/api/user-creations` | GET/POST | Payload | User creations |

## Template Editing

### Initialize Canvas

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
```

### Apply Constraints

```typescript
// Lock element
obj.set({
  lockMovementX: true,
  lockMovementY: true,
  lockScalingX: true,
  lockScalingY: true,
  lockRotation: true,
  selectable: false,
  evented: false,
})

// Allow specific edits only
obj.set({
  lockMovementX: !permissions.canMove,
  lockMovementY: !permissions.canMove,
  lockScalingX: !permissions.canResize,
  lockScalingY: !permissions.canResize,
  lockRotation: !permissions.canRotate,
})
```

### Add Objects

```typescript
import { FabricText, FabricImage, Rect } from 'fabric'

// Add text
const text = new FabricText('Hello World', {
  left: 100,
  top: 100,
  fontSize: 32,
  fill: '#000000',
  fontFamily: 'Inter',
  name: 'headline',
})
canvas.add(text)

// Add rectangle
const rect = new Rect({
  left: 100,
  top: 200,
  width: 200,
  height: 100,
  fill: '#3b82f6',
  name: 'blue-box',
})
canvas.add(rect)

// Add image
FabricImage.fromURL('/images/logo.png').then((img) => {
  img.set({ left: 100, top: 300, name: 'logo' })
  canvas.add(img)
})
```

### Export Canvas

```typescript
// Export as JSON
const json = canvas.toJSON()

// Export as image
const dataURL = canvas.toDataURL({
  format: 'png',
  quality: 0.9,
  multiplier: 2, // 2x resolution
})

// Export as blob
const blob = await new Promise((resolve) => {
  canvas.toCanvasElement().toBlob(resolve, 'image/png', 0.9)
})
```

## Database Queries

### Complex Queries

```typescript
// AND/OR logic
await payload.find({
  collection: 'templates',
  where: {
    and: [
      { _status: { equals: 'published' } },
      {
        or: [
          { category: { equals: 'social' } },
          { category: { equals: 'web' } },
        ],
      },
    ],
  },
})

// Nested relationships
await payload.find({
  collection: 'templates',
  where: {
    'brand.slug': { equals: 'acme-corp' },
  },
  depth: 2,
})

// Array contains
await payload.find({
  collection: 'templates',
  where: {
    'tags.tag': { contains: 'promotion' },
  },
})
```

### Operators

```typescript
// Text operators
{ name: { equals: 'Template' } }
{ name: { not_equals: 'Template' } }
{ name: { contains: 'brand' } }          // Case-insensitive
{ name: { like: 'brand template' } }     // All words present

// Number operators
{ price: { greater_than: 100 } }
{ price: { less_than: 1000 } }
{ price: { greater_than_equal: 100 } }
{ price: { less_than_equal: 1000 } }

// Array operators
{ category: { in: ['social', 'print'] } }
{ category: { not_in: ['email'] } }
{ category: { all: ['featured', 'new'] } }

// Existence
{ thumbnail: { exists: true } }
{ thumbnail: { exists: false } }
```

## Component Patterns

### Server Component with Payload

```tsx
import { getPayload } from 'payload'
import config from '@payload-config'

export default async function BrandPage({ params }) {
  const payload = await getPayload({ config })
  
  const brands = await payload.find({
    collection: 'brands',
    where: { slug: { equals: params.slug } },
  })
  
  const brand = brands.docs[0]
  
  return <div>{brand.name}</div>
}
```

### Client Component with State

```tsx
'use client'
import { useState, useEffect } from 'react'

export function BrandSelector() {
  const [brands, setBrands] = useState([])
  const [loading, setLoading] = useState(true)
  
  useEffect(() => {
    fetch('/api/brands')
      .then((res) => res.json())
      .then((data) => {
        setBrands(data.docs)
        setLoading(false)
      })
  }, [])
  
  if (loading) return <div>Loading...</div>
  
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

### Form with Validation

```tsx
'use client'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'

const schema = z.object({
  name: z.string().min(1, 'Required'),
  email: z.string().email('Invalid email'),
})

export function MyForm() {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '' },
  })
  
  const onSubmit = async (data) => {
    const response = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    
    if (response.ok) {
      toast.success('Saved!')
    }
  }
  
  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      <input {...form.register('name')} />
      {form.formState.errors.name && (
        <span>{form.formState.errors.name.message}</span>
      )}
      <button type="submit">Submit</button>
    </form>
  )
}
```

## Troubleshooting

### Types Out of Sync

**Problem**: TypeScript errors after modifying collections

**Solution**:
```bash
pnpm generate:types
pnpm type-check
```

### Import Map Issues

**Problem**: Admin components not found

**Solution**:
```bash
pnpm generate:importmap
```

### Database Connection

**Problem**: Cannot connect to PostgreSQL

**Solution**:
```bash
# Check if PostgreSQL is running
docker-compose ps postgres

# Restart PostgreSQL
docker-compose restart postgres

# Check connection string
echo $DATABASE_URI
```

### Build Errors

**Problem**: Build fails with cache issues

**Solution**:
```bash
rm -rf .next
pnpm build
```

### Payload Admin Not Loading

**Problem**: /admin returns 404

**Solution**:
1. Check `payload.config.ts` has correct admin config
2. Verify environment variables are set
3. Clear Next.js cache: `rm -rf .next`
4. Check terminal for errors

### Canvas Not Rendering

**Problem**: Template editor shows blank canvas

**Solution**:
1. Check browser console for errors
2. Verify Fabric.js is installed: `pnpm list fabric`
3. Check canvas dimensions are valid
4. Ensure `canvasData` is valid JSON

### Session Not Persisting

**Problem**: User logged out after refresh

**Solution**:
1. Check `BETTER_AUTH_SECRET` is set
2. Verify cookies are enabled in browser
3. Check `BETTER_AUTH_URL` matches your domain
4. Clear browser cookies and try again

### Offline Mode Not Working

**Problem**: Service worker not caching

**Solution**:
1. Check service worker is registered: Check DevTools > Application > Service Workers
2. Verify `sw.ts` compiles to `public/sw.js` during build (Serwist)
3. Check console for service worker errors
4. Unregister and re-register: DevTools > Application > Service Workers > Unregister

### OIDC SSO not redirecting

**Problem**: Clicking "Sign in with OIDC SSO" fails or loops

**Solution**:
1. Check `YUNOHOST_OIDC_DISCOVERY_URL` is set and reachable
2. Verify the user has access in Pocket-ID — open the OIDC client in Pocket-ID admin and check **Allowed Users**
3. Confirm the callback URL registered in Pocket-ID is exactly:
   ```
   https://your-domain.com/api/auth/oauth2/callback/yunohost
   ```
   (Note: it's `/oauth2/` not `/callback/` — `genericOAuth` plugin uses this prefix)

### Migrations not applying

**Problem**: Schema changes or better-auth tables missing after deploy

**Solution**:
```bash
ssh deploy@<server-ip>
cd /srv/brand-platform

# Rebuild migrator image first (important after code changes)
docker compose --profile migrate build migrator

# Run all migrations
docker compose --profile migrate run --rm migrator

# Run better-auth migrations only
docker compose --profile migrate run --rm migrator sh -c "node_modules/.bin/better-auth migrate"
```

### Docker build pnpm engine error

**Problem**: Build fails with `ERR_PNPM_UNSUPPORTED_ENGINE` or corepack installs pnpm@11

**Solution**: The Dockerfile pins pnpm@10 via `corepack prepare pnpm@10 --activate`. Verify both the `deps` and `builder` stages contain that line. Then rebuild:

Only branch builds (`GIT_BRANCH` other than `main`) compile on the server:

```bash
ssh deploy@<server-ip>
cd /srv/brand-platform
docker compose build --no-cache app
```

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `⌘K` / `Ctrl+K` | Open command palette |
| `⌘S` / `Ctrl+S` | Save (in editor) |
| `⌘Z` / `Ctrl+Z` | Undo |
| `⌘⇧Z` / `Ctrl+Shift+Z` | Redo |
| `Delete` / `Backspace` | Delete selected object |
| `Arrow Keys` | Move object 1px |
| `Shift + Arrow Keys` | Move object 10px |
| `⌘D` / `Ctrl+D` | Duplicate object |

## Environment Variables

```bash
# Required
DATABASE_URI=postgresql://user:pass@localhost:5432/db
PAYLOAD_SECRET=your-secret-key
BETTER_AUTH_SECRET=your-auth-secret
BETTER_AUTH_URL=http://localhost:3000

# Optional
WORDPRESS_SSO_SECRET=shared-secret
WORDPRESS_URL=http://wordpress.local
```

## Quick Links

- [Full Documentation](./README.md)
- [Development Guide](./development.md)
- [Template System](./template-system.md)
- [Collections](./collections.md)
- [Architecture](./architecture.md)
