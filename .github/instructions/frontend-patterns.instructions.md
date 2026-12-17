# Frontend Patterns

Related: `ui-components.instructions.md`, `api-routes.instructions.md`, `template-system.instructions.md`

## Route Structure

`/dashboard/**` are **frontend management pages** (Next.js, better-auth session, role-gated in the pages). `/admin` is the **Payload admin panel**, served from `src/app/(payload)/` — not part of this tree.

```
src/app/(frontend)/
├── layout.tsx, page.tsx    # Root layout (Header, BrandProvider, PWASync, OfflineIndicator) + homepage (start-page components)
├── error.tsx, not-found.tsx
├── globals.css, styles.css
├── ~offline/               # PWA offline fallback
├── assets/                 # Asset downloads (page + loading)
├── auth/yunohost/2fa/      # Mandatory TOTP gate for OIDC/YunoHost SSO users (TotpForm)
├── brand/
│   ├── layout.tsx, page.tsx        # Brand portal index (brand selector)
│   ├── guidelines/[slug]/          # Standalone guideline detail
│   └── [slug]/
│       ├── layout.tsx, page.tsx    # Brand cache/colors providers + brand hub overview; section pages wrap content in BrandDetailLayout (SectionNav + PageToc)
│       ├── identity/, voice/, accessibility/
│       ├── colors/, typography/, logos/, imagery/, iconography/, layouts/
│       ├── guidelines/             # Brand-specific guidelines
│       └── moodboards/ + [moodboardId]/
├── dashboard/              # Frontend management (NOT Payload /admin)
│   ├── layout.tsx, page.tsx        # User dashboard
│   ├── invitations/                # Invitation management
│   ├── users/                      # User management
│   ├── settings/                   # Platform settings toggles (WordPress SSO, YunoHost SSO, template builder)
│   ├── wordpress-sso/              # WordPress SSO status & monitoring
│   └── yunohost-sso/               # OIDC SSO status & monitoring
├── imprint/                # Imprint page
├── login/                  # better-auth sign-in (LoginClient)
├── register/               # better-auth sign-up
├── my-creations/           # User's saved designs (CreationsGrid)
│   └── [id]/edit/                  # Edit existing creation (CreationEditor)
├── settings/               # Account settings
│   ├── password/, two-factor/ (TwoFactorClient)
│   ├── connected-accounts/         # OAuth/OIDC linked accounts
│   └── emergency-access/           # Emergency tokens, backup codes
├── template-builder/
│   ├── layout.tsx, page.tsx        # Builder layout + template listing
│   ├── new/                        # New template (TemplateWizard)
│   └── [id]/                       # Canvas editor (page + loading)
└── templates/
    ├── page.tsx                    # Listing (TemplateFilters + TemplateGrid)
    └── [id]/
        ├── edit/                   # User editing (TemplateEditor)
        └── preview/                # Preview (TemplatePreview)
```

## Server Components (Default)

Server Components can directly use Payload Local API:

```typescript
// src/app/(frontend)/templates/page.tsx
import { getPayload } from 'payload'
import config from '@/payload.config'

export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string }>
}) {
  const { category, search } = await searchParams
  const payload = await getPayload({ config: await config })

  const templates = await payload.find({
    collection: 'templates',
    where: {
      and: [
        { status: { equals: 'published' } },
        ...(category && category !== 'all'
          ? [{ category: { equals: category } }]
          : []),
      ],
    },
    limit: 50,
    sort: '-createdAt',
  })

  return (
    <div className="container py-8">
      <h1 className="text-3xl font-bold mb-8">Templates</h1>
      <TemplateFilters selectedCategory={category || 'all'} />
      <TemplateGrid templates={templates.docs} />
    </div>
  )
}
```

### Key Pattern: Await Config

```typescript
// Always await both config and getPayload
const payload = await getPayload({ config: await config })
```

## Client Components

Mark with `'use client'` directive at file top:

```typescript
// src/app/(frontend)/templates/TemplateFilters.tsx
'use client'

import { useRouter, useSearchParams } from 'next/navigation'

interface TemplateFiltersProps {
  selectedCategory: string
}

export function TemplateFilters({ selectedCategory }: TemplateFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleCategoryChange = (value: string) => {
    const params = new URLSearchParams(searchParams.toString())
    if (value === 'all') {
      params.delete('category')
    } else {
      params.set('category', value)
    }
    router.push(`/templates?${params.toString()}`)
  }

  return (
    <select
      value={selectedCategory}
      onChange={(e) => handleCategoryChange(e.target.value)}
    >
      <option value="all">All Categories</option>
      <option value="social-media">Social Media</option>
      <option value="print">Print</option>
      {/* ... */}
    </select>
  )
}
```

## Layout Pattern

```typescript
// src/app/(frontend)/layout.tsx
import { Header } from '@/components/layout/Header'
import { CommandPalette } from '@/components/search/CommandPalette'
import { BrandProvider } from '@/components/brand/BrandProvider'
import { PWASync } from '@/components/layout/PWASync'
import { OfflineIndicator } from '@/components/layout/OfflineIndicator'
import './globals.css'

export const metadata = {
  title: 'Brand Platform',
  description: 'Brand management platform for creating on-brand marketing materials',
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <BrandProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <CommandPalette />
          <OfflineIndicator />
          <PWASync />
        </BrandProvider>
      </body>
    </html>
  )
}
```

## Data Fetching Patterns

### Pattern 1: Direct Payload Query (Server Component)

```typescript
// Best for: Public data, no auth needed
export default async function BrandPage() {
  const payload = await getPayload({ config: await config })
  
  const { docs: palettes } = await payload.find({
    collection: 'color-palettes',
    depth: 1,
  })
  
  return <ColorPaletteDisplay palettes={palettes} />
}
```

### Pattern 2: Dynamic Route with Params

```typescript
// src/app/(frontend)/brand/[slug]/page.tsx
export default async function GuidelinePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const payload = await getPayload({ config: await config })

  const { docs } = await payload.find({
    collection: 'guidelines',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 2,
  })

  const guideline = docs[0]
  if (!guideline) notFound()

  return <GuidelineContent guideline={guideline} />
}
```

### Pattern 3: Generate Static Params

```typescript
export async function generateStaticParams() {
  const payload = await getPayload({ config: await config })
  
  const { docs } = await payload.find({
    collection: 'guidelines',
    where: { visibility: { equals: 'public' } },
    limit: 100,
  })
  
  return docs.map((doc) => ({ slug: doc.slug }))
}
```

### Pattern 4: Search Params Filtering

```typescript
export default async function TemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; search?: string; page?: string }>
}) {
  const { category, search, page } = await searchParams
  const currentPage = parseInt(page || '1', 10)
  
  const payload = await getPayload({ config: await config })
  
  const templates = await payload.find({
    collection: 'templates',
    where: {
      ...(category && { category: { equals: category } }),
      ...(search && {
        or: [
          { name: { contains: search } },
          { description: { contains: search } },
        ],
      }),
    },
    page: currentPage,
    limit: 12,
  })
  
  return (
    <>
      <TemplateGrid templates={templates.docs} />
      <Pagination
        currentPage={currentPage}
        totalPages={templates.totalPages}
      />
    </>
  )
}
```

## Client-Side Data Fetching

When you need authenticated data in Client Components:

```typescript
'use client'

import { useEffect, useState } from 'react'

export function UserCreations() {
  const [creations, setCreations] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/user-creations')
      .then((res) => res.json())
      .then((data) => {
        setCreations(data.docs)
        setLoading(false)
      })
  }, [])

  if (loading) return <Skeleton />
  
  return (
    <div className="grid grid-cols-3 gap-4">
      {creations.map((creation) => (
        <CreationCard key={creation.id} creation={creation} />
      ))}
    </div>
  )
}
```

## Component Organization

```
src/components/
├── ui/                 # Radix-based primitives (Button, Card, Dialog, etc.)
├── layout/             # Header, Footer, UserMenu, LanguageToggle, CookieConsent, OfflineIndicator, PWASync
├── brand/              # Brand providers, navigation and section displays
│   ├── BrandProvider.tsx
│   ├── BrandSwitcher.tsx
│   ├── BrandDetailLayout.tsx
│   ├── ColorPaletteDisplay.tsx
│   ├── TypographyDisplay.tsx
│   ├── LogoGallery.tsx
│   ├── IconographyDisplay.tsx
│   ├── ImageryDisplay.tsx
│   ├── LayoutSystemDisplay.tsx
│   ├── ...
│   └── start-page/         # Homepage start-page components
│       ├── StartPageHero.tsx
│       ├── StartPageQuickLinks.tsx
│       ├── StartPageAnnouncements.tsx
│       ├── StartPageRecentActivity.tsx
│       ├── color-utils.ts
│       └── icon-map.ts
├── template-builder/   # Canvas editor (see template-system.instructions.md)
├── admin/              # Payload admin custom components (custom fields, brand import/export, RegeneratePreviewButton, TemplateBuilder/)
├── assets/             # AssetDetailModal, AssetsBrandSelector, AssetsSectionsWrapper, DownloadableAssetsSection
├── search/             # Command palette and search
│   ├── CommandPalette.tsx
│   ├── SearchTabs.tsx
│   ├── SearchFooter.tsx
│   ├── RecentSearches.tsx
│   └── results/            # Search result display components
│       ├── ColorResult.tsx
│       ├── TemplateResult.tsx
│       ├── GuidelineResult.tsx
│       ├── LogoResult.tsx
│       ├── AssetResult.tsx
│       ├── TypographyResult.tsx
│       └── GenericResult.tsx
├── PlatformSettingsProvider.tsx  # Client context for PlatformSettings global
└── RichText.tsx        # Lexical editor wrapper
```

## `src/lib` Module Map

| Area | Files |
|------|-------|
| Auth | `auth.ts`, `auth-client.ts`, `payload-auth-strategy.ts`, `emergency-tokens.ts`, `invitation-helpers.ts` |
| SSO | `wordpress-sync.ts`, `pocketid-api.ts`, `yunohost-pending-sessions.ts` |
| Access | `access/brand-access.ts`, `access/roles.ts` |
| Server actions | `actions/` — `brands.ts`, `set-invitation-cookie.ts`, `initiate-yunohost-sso.ts`, `complete-yunohost-setup.ts`, `update-platform-settings.ts` |
| Platform | `env.ts`, `platform-settings.ts`, `quotas.ts`, `rate-limiter.ts`, `activity-log.ts`, `email.ts`, `brand-cookie.ts`, `search-types.ts` |
| Brands | `brand-export.ts`, `brand-import.ts` |
| Canvas | `canvas/serialization.ts`, `canvas/snapping/`, `canvas-history.ts`, `canvas-skeleton.ts` |
| Hooks | `hooks/` — React (`useCanvasHistory`, `useMediaQuery`) + Payload (`appendCopyOnDuplicate`, `cleanupThumbnail`) |
| Layout grids | `layout/grid-geometry.ts`, `layout/grid-presets.ts` |
| Lexical | `lexical/brandColor/` |
| Offline | `offline/` — `brand-store.ts`, `sync-manager.ts`, `session-cache.ts`, `index.ts` |
| Utils | `utils.ts` (`cn`), `utils/` — `brand-font-vars`, `extract-plain-text`, `get-brand-by-slug`, `get-visible-brand-palettes`, `php-security`, `safe-redirect` |

## i18n (Internationalization)

The project uses `next-intl` with German as default locale:

```typescript
// src/i18n/config.ts
locales: ['de', 'en']
defaultLocale: 'de'
```

```typescript
// Server Components
import { getTranslations } from 'next-intl/server'

export default async function Page() {
  const t = await getTranslations('templates')
  return <h1>{t('title')}</h1>
}

// Client Components
import { useTranslations } from 'next-intl'

export function MyComponent() {
  const t = useTranslations('templates')
  return <h1>{t('title')}</h1>
}
```

Translation files: `messages/de.json`, `messages/en.json`

## Importing Types

```typescript
import type { Template, ColorPalette, User } from '@/payload-types'

interface TemplateGridProps {
  templates: Template[]
}
```

## Key Files

- `src/app/(frontend)/layout.tsx` - Root layout with Header, BrandProvider, PWASync
- `src/app/(frontend)/page.tsx` - Homepage with start-page components
- `src/app/(frontend)/templates/page.tsx` - Server Component template listing
- `src/app/(frontend)/brand/[slug]/page.tsx` - Brand overview
- `src/app/(frontend)/brand/[slug]/layout.tsx` - Brand layout (BrandCacheProvider, BrandColorsProvider, brand fonts)
- `src/components/brand/BrandDetailLayout.tsx` - Section page shell with SectionNav + PageToc
- `src/app/(frontend)/brand/[slug]/identity/page.tsx` - Brand identity & positioning
- `src/app/(frontend)/brand/[slug]/voice/page.tsx` - Brand voice & tone
- `src/app/(frontend)/template-builder/page.tsx` - Template listing for builder
- `src/app/(frontend)/template-builder/[id]/page.tsx` - Canvas editor for specific template
- `src/app/(frontend)/template-builder/new/` - New template creation wizard
- `src/app/(frontend)/dashboard/page.tsx` - User dashboard
- `src/app/(frontend)/dashboard/users/page.tsx` - Admin user management
- `src/app/(frontend)/dashboard/invitations/page.tsx` - Invitation management (admin)
- `src/app/(frontend)/dashboard/wordpress-sso/page.tsx` - WordPress SSO monitoring
- `src/app/(frontend)/dashboard/yunohost-sso/page.tsx` - OIDC SSO monitoring (admin)
- `src/app/(frontend)/settings/password/page.tsx` - Password change
- `src/app/(frontend)/my-creations/page.tsx` - User's saved designs
- `src/components/layout/Header.tsx` - Navigation component
- `src/components/brand/BrandProvider.tsx` - Brand context provider
- `src/components/brand/BrandSwitcher.tsx` - Brand selection
- `src/components/brand/start-page/` - Homepage start-page components (Hero, QuickLinks, Announcements, RecentActivity)
- `src/components/search/CommandPalette.tsx` - Global search with fuzzy matching
- `src/lib/brand-cookie.ts` - Brand selection persistence (get/set/clear cookie)
- `src/lib/actions/brands.ts` - Server action: `clearStaleBrandCookie()`
- `src/lib/access/brand-access.ts` - Brand-scoped access control utilities
- `src/middleware.ts` - Brand cookie → URL rewriting (no redirect)
- `src/i18n/config.ts` - Locale configuration (de/en)

## Middleware

`src/middleware.ts` runs on all frontend routes (excludes `/api/**`, `/admin/**`, `/_next/**`, static files).

**Purpose**: Persistent brand selection via URL parameter injection.

```typescript
// Flow:
// 1. If URL already has ?brand= param → skip
// 2. If URL has ?clearBrand → delete cookie, redirect without param
// 3. If brand cookie exists → URL rewrite (not redirect) to add ?brand={slug}
//    (seamless — no page reload, no visible URL change to user)
```

This means every page component receives `searchParams.brand` transparently when a brand is selected, without requiring the user to re-select after navigation.
