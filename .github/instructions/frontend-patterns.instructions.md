# Frontend Patterns

Related: `ui-components.instructions.md`, `api-routes.instructions.md`, `template-system.instructions.md`

## Route Structure

```
src/app/(frontend)/
├── layout.tsx              # Root layout: Header + BrandProvider + PWASync + OfflineIndicator
├── page.tsx                # Homepage (hero + quick access cards + start-page components)
├── globals.css             # Tailwind styles
├── styles.css              # Additional styles
├── assets/
│   └── page.tsx            # Asset downloads (DownloadableAssetsSection)
├── brand/
│   ├── page.tsx            # Brand portal index (brand selector)
│   ├── guidelines/
│   │   └── page.tsx        # Standalone guidelines listing
│   └── [slug]/
│       ├── layout.tsx      # Brand detail layout with SidebarNav
│       ├── page.tsx        # Brand overview
│       ├── identity/
│       │   └── page.tsx    # Brand identity & positioning
│       ├── voice/
│       │   └── page.tsx    # Brand voice & tone (tonality, personality)
│       ├── accessibility/
│       │   └── page.tsx    # Accessibility guidelines
│       ├── governance/
│       │   └── page.tsx    # Brand governance & contact
│       ├── colors/
│       │   └── page.tsx    # Color palettes display
│       ├── typography/
│       │   └── page.tsx    # Typography specs display
│       ├── logos/
│       │   └── page.tsx    # Logo gallery
│       ├── imagery/
│       │   └── page.tsx    # Imagery guidelines
│       ├── iconography/
│       │   └── page.tsx    # Iconography guidelines
│       ├── layouts/
│       │   └── page.tsx    # Layout systems
│       └── guidelines/
│           └── page.tsx    # Brand-specific guidelines
├── dashboard/
│   ├── layout.tsx          # Dashboard layout
│   ├── page.tsx            # User dashboard
│   ├── invitations/
│   │   └── page.tsx        # Invitation management (admin)
│   ├── users/
│   │   └── page.tsx        # Admin user management
│   ├── wordpress-sso/
│   │   └── page.tsx        # SSO status & monitoring
│   └── yunohost-sso/
│       └── page.tsx        # YunoHost SSO status & monitoring (admin)
├── login/
│   └── page.tsx            # better-auth sign-in form
├── register/
│   └── page.tsx            # better-auth sign-up form
├── my-creations/
│   ├── page.tsx            # User's saved/exported designs
│   └── [id]/
│       └── edit/           # Edit existing creation
├── settings/
│   ├── password/
│   │   └── page.tsx        # Change password
│   ├── two-factor/
│   │   └── page.tsx        # 2FA setup/management
│   ├── connected-accounts/
│   │   └── page.tsx        # Manage OAuth/OIDC connected accounts
│   └── emergency-access/
│       └── page.tsx        # Emergency tokens, backup codes
├── template-builder/
│   ├── layout.tsx          # Builder-specific layout
│   ├── page.tsx            # Template listing for builder
│   ├── new/                # New template creation (TemplateWizard)
│   └── [id]/
│       ├── loading.tsx     # Loading skeleton
│       └── page.tsx        # Load template in builder
├── templates/
│   ├── page.tsx            # Template listing (grid + filters)
│   └── [id]/
│       └── page.tsx        # Template detail/preview
└── ~offline/
    └── page.tsx            # PWA offline fallback page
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
├── ui/                 # 23 Radix-based primitives (Button, Card, Dialog, etc.)
├── layout/             # Layout components
│   ├── Header.tsx
│   ├── LanguageToggle.tsx
│   ├── OfflineIndicator.tsx
│   ├── PWASync.tsx
│   └── UserMenu.tsx
├── brand/              # Brand-specific displays (19+ components)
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
├── template-builder/   # Canvas editor (12 components)
│   ├── BuilderCanvas.tsx
│   ├── BuilderContext.tsx
│   ├── BuilderToolbar.tsx
│   ├── ElementConfigPanel.tsx
│   ├── LayersPanel.tsx
│   ├── PropertiesPanel.tsx
│   ├── StatusBar.tsx
│   ├── TemplateWizard.tsx
│   ├── TemplateListGrid.tsx
│   └── TemplateBuilderClient.tsx
├── admin/              # Payload admin custom components
│   ├── RegeneratePreviewButton.tsx
│   └── TemplateBuilder/
├── assets/             # Asset browsing and download
│   ├── AssetDetailModal.tsx
│   └── DownloadableAssetsSection.tsx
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
└── RichText.tsx        # Lexical editor wrapper
```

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
- `src/app/(frontend)/brand/[slug]/layout.tsx` - Brand detail layout with SidebarNav
- `src/app/(frontend)/brand/[slug]/identity/page.tsx` - Brand identity & positioning
- `src/app/(frontend)/brand/[slug]/voice/page.tsx` - Brand voice & tone
- `src/app/(frontend)/template-builder/page.tsx` - Template listing for builder
- `src/app/(frontend)/template-builder/[id]/page.tsx` - Canvas editor for specific template
- `src/app/(frontend)/template-builder/new/` - New template creation wizard
- `src/app/(frontend)/dashboard/page.tsx` - User dashboard
- `src/app/(frontend)/dashboard/users/page.tsx` - Admin user management
- `src/app/(frontend)/dashboard/invitations/page.tsx` - Invitation management (admin)
- `src/app/(frontend)/dashboard/wordpress-sso/page.tsx` - WordPress SSO monitoring
- `src/app/(frontend)/dashboard/yunohost-sso/page.tsx` - YunoHost SSO monitoring (admin)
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
