# Frontend Patterns

Related: `ui-components.instructions.md`, `api-routes.instructions.md`, `template-system.instructions.md`

## Route Structure

```
src/app/(frontend)/
├── layout.tsx              # Root layout: Header + CommandPalette
├── page.tsx                # Homepage
├── globals.css             # Tailwind styles
├── templates/
│   ├── page.tsx            # Server Component - template library
│   ├── TemplateGrid.tsx    # Client Component - grid display
│   ├── TemplateFilters.tsx # Client Component - category filter
│   └── [id]/
│       ├── edit/
│       │   ├── page.tsx           # Server: loads template + palettes + fonts
│       │   └── TemplateEditor.tsx # Client: Fabric.js editor
│       └── preview/
│           ├── page.tsx
│           └── TemplatePreview.tsx
├── brand/
│   ├── page.tsx            # Brand portal index
│   └── [slug]/
│       └── page.tsx        # Individual guideline page
├── assets/
│   └── page.tsx            # Asset downloads
└── login/
    └── page.tsx            # Authentication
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
        <Header />
        <main className="flex-1">{children}</main>
        <CommandPalette />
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
├── ui/                 # Primitives (Button, Card, Input, etc.)
├── layout/             # Layout components (Header, Footer)
├── brand/              # Brand-specific displays
│   ├── ColorPaletteDisplay.tsx
│   ├── TypographyDisplay.tsx
│   └── LogoGallery.tsx
└── search/             # Search components
    └── CommandPalette.tsx
```

## Importing Types

```typescript
import type { Template, ColorPalette, User } from '@/payload-types'

interface TemplateGridProps {
  templates: Template[]
}
```

## Key Files

- `src/app/(frontend)/layout.tsx` - Root layout with Header
- `src/app/(frontend)/templates/page.tsx` - Server Component example
- `src/app/(frontend)/templates/TemplateFilters.tsx` - Client Component example
- `src/components/layout/Header.tsx` - Navigation component
