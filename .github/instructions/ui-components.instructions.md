# UI Components

Related: `frontend-patterns.instructions.md`

## Stack

- **Radix UI** - Accessible primitives (`@radix-ui/react-*`)
- **Tailwind CSS v4** - Utility-first styling
- **class-variance-authority (CVA)** - Variant management
- **tailwind-merge** - Class deduplication
- **Tabler Icons** - Icon library (`@tabler/icons-react`)

## Component Location

```
src/components/
├── ui/                 # Radix-based primitives (shadcn style)
│   ├── accordion.tsx
│   ├── alert.tsx
│   ├── alert-dialog.tsx
│   ├── avatar.tsx
│   ├── back-to-top.tsx
│   ├── badge.tsx
│   ├── button.tsx
│   ├── card.tsx
│   ├── checkbox.tsx
│   ├── command.tsx
│   ├── dialog.tsx
│   ├── dropdown-menu.tsx
│   ├── heading.tsx
│   ├── input.tsx
│   ├── label.tsx
│   ├── popover.tsx
│   ├── scroll-area.tsx
│   ├── select.tsx
│   ├── separator.tsx
│   ├── sheet.tsx
│   ├── slider.tsx
│   ├── stepper.tsx
│   ├── switch.tsx
│   ├── table.tsx
│   ├── tabs.tsx
│   └── tooltip.tsx
├── layout/             # Layout components
│   ├── CookieConsent.tsx
│   ├── Footer.tsx
│   ├── Header.tsx
│   ├── LanguageToggle.tsx
│   ├── OfflineIndicator.tsx
│   ├── PWASync.tsx
│   └── UserMenu.tsx
├── brand/              # Brand display components
│   ├── BrandCacheProvider.tsx
│   ├── BrandColorChip.tsx
│   ├── BrandColorsProvider.tsx
│   ├── BrandDetailLayout.tsx
│   ├── BrandLink.tsx
│   ├── BrandProvider.tsx
│   ├── BrandSectionCard.tsx
│   ├── BrandSwitcher.tsx
│   ├── ClearBrandFilter.tsx
│   ├── ColorPaletteDisplay.tsx
│   ├── ColorSwatchThumbnail.tsx
│   ├── GridViewer.tsx
│   ├── GridVisualizer.tsx
│   ├── GuidelineView.tsx
│   ├── IconographyDisplay.tsx
│   ├── IconographyThumbnail.tsx
│   ├── ImageCarousel.tsx
│   ├── ImageryDisplay.tsx
│   ├── LayoutSystemDisplay.tsx
│   ├── LogoDetailDialog.tsx
│   ├── LogoGallery.tsx
│   ├── MoodboardGrid.tsx
│   ├── PageToc.tsx
│   ├── PersonalityTraits.tsx
│   ├── SectionNav.tsx
│   ├── TonalityMatrix.tsx
│   ├── TypographyDisplay.tsx
│   ├── TypographyThumbnail.tsx
│   ├── ValuesGrid.tsx
│   ├── hub/                # Brand hub page (BrandHubHero, HubGovernanceStrip, HubTiles)
│   └── start-page/         # Homepage start-page components
│       ├── StartPageHero.tsx           # Hero section with CTA
│       ├── StartPageQuickLinks.tsx     # Quick navigation links with icons
│       ├── StartPageAnnouncements.tsx  # News/announcements display
│       ├── StartPageRecentActivity.tsx # Recent template/brand activity
│       ├── color-utils.ts             # Color manipulation utilities
│       └── icon-map.ts                # Tabler icon name mapping
├── template-builder/   # Canvas editor (see template-system.instructions.md)
├── admin/              # Custom Payload admin components
│   ├── BrandColorBlockLabel.tsx     # Lexical brandColor block label
│   ├── BrandColorPicker.tsx
│   ├── BrandExportButton.tsx        # Brand ZIP export
│   ├── BrandImportLink.tsx / BrandImportView.tsx  # Brand ZIP import
│   ├── GridFormatPresetField.tsx / GridPreviewField.tsx  # LayoutSystems fields
│   ├── MoodboardColorPicker.tsx
│   ├── RegeneratePreviewButton.tsx  # Template preview regeneration button
│   └── TemplateBuilder/            # Admin visual builder tab
├── assets/             # Asset management
│   ├── AssetDetailModal.tsx
│   ├── AssetsBrandSelector.tsx
│   ├── AssetsSectionsWrapper.tsx
│   └── DownloadableAssetsSection.tsx
├── search/             # Command palette and search system
│   ├── CommandPalette.tsx    # Global search (Cmd+K / Ctrl+K)
│   ├── SearchTabs.tsx        # Tab filtering (All, Colors, Templates, etc.)
│   ├── SearchFooter.tsx      # Keyboard shortcut hints
│   ├── RecentSearches.tsx    # Recent search history
│   └── results/              # Typed search result components (7)
│       ├── ColorResult.tsx
│       ├── TemplateResult.tsx
│       ├── GuidelineResult.tsx
│       ├── LogoResult.tsx
│       ├── AssetResult.tsx
│       ├── TypographyResult.tsx
│       └── GenericResult.tsx
└── RichText.tsx        # Lexical editor wrapper
```

## Utility Function: `cn()`

Combines `clsx` and `tailwind-merge` for conditional classes:

```typescript
// src/lib/utils.ts
import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

Usage:

```typescript
import { cn } from '@/lib/utils'

<div className={cn(
  "base-styles",
  isActive && "active-styles",
  className  // Props override
)} />
```

## CVA Variant Pattern

Define component variants with `class-variance-authority`:

```typescript
// src/components/ui/button.tsx
import { cva, type VariantProps } from "class-variance-authority"

const buttonVariants = cva(
  // Base styles (always applied)
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline: "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm: "h-8 rounded-md px-3 text-xs",
        lg: "h-10 rounded-md px-8",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    )
  }
)
```

Usage:

```typescript
<Button variant="outline" size="sm">Click me</Button>
<Button variant="destructive">Delete</Button>
<Button asChild>
  <Link href="/somewhere">Link Button</Link>
</Button>
```

## Card Component

```typescript
// src/components/ui/card.tsx
const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        "rounded-lg border bg-card text-card-foreground shadow-sm",
        className
      )}
      {...props}
    />
  )
)

const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn("flex flex-col space-y-1.5 p-6", className)}
      {...props}
    />
  )
)

const CardTitle = forwardRef<HTMLParagraphElement, HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn("text-2xl font-semibold leading-none tracking-tight", className)}
      {...props}
    />
  )
)

const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
  )
)
```

Usage:

```typescript
<Card>
  <CardHeader>
    <CardTitle>Template Name</CardTitle>
  </CardHeader>
  <CardContent>
    <p>Description</p>
  </CardContent>
</Card>
```

## Tabler Icons

Import icons from `@tabler/icons-react`:

```typescript
import {
  IconTemplate,
  IconBook2,
  IconPalette,
  IconArrowRight,
  IconSearch,
  IconUser,
  IconMenu2,
  IconDeviceFloppy,
  IconDownload,
  IconPhoto,
  IconTypography,
  IconLock,
  IconLockOpen,
} from '@tabler/icons-react'

// Usage with size and color
<IconTemplate className="h-6 w-6 text-primary" />
<IconSearch className="h-4 w-4 text-muted-foreground" />
```

Icon naming: `Icon` + PascalCase name (e.g., `IconArrowRight`, `IconDeviceFloppy`)

Browse icons: https://tabler.io/icons

## Command Palette (cmdk)

Uses `cmdk` library with Fuse.js for fuzzy search:

```typescript
// src/components/search/CommandPalette.tsx
'use client'

import { useEffect, useState } from 'react'
import { Command } from 'cmdk'
import Fuse from 'fuse.js'

export function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')

  // Keyboard shortcut: Cmd+K / Ctrl+K
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  // Fuzzy search setup
  const fuse = new Fuse(allItems, {
    keys: ['title', 'description', 'keywords'],
    threshold: 0.3,
    includeScore: true,
  })

  const results = search ? fuse.search(search) : allItems

  return (
    <Command.Dialog open={open} onOpenChange={setOpen}>
      <Command.Input
        value={search}
        onValueChange={setSearch}
        placeholder="Search templates, guidelines..."
      />
      <Command.List>
        <Command.Empty>No results found.</Command.Empty>
        {results.map((item) => (
          <Command.Item key={item.id} onSelect={() => navigate(item.href)}>
            {item.title}
          </Command.Item>
        ))}
      </Command.List>
    </Command.Dialog>
  )
}
```

## Radix UI Patterns

### Dialog

```typescript
import * as Dialog from '@radix-ui/react-dialog'

<Dialog.Root open={open} onOpenChange={setOpen}>
  <Dialog.Trigger asChild>
    <Button>Open Dialog</Button>
  </Dialog.Trigger>
  <Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 bg-black/50" />
    <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-background p-6 rounded-lg">
      <Dialog.Title>Title</Dialog.Title>
      <Dialog.Description>Description</Dialog.Description>
      {/* Content */}
      <Dialog.Close asChild>
        <Button variant="outline">Close</Button>
      </Dialog.Close>
    </Dialog.Content>
  </Dialog.Portal>
</Dialog.Root>
```

### Select

```typescript
import * as Select from '@radix-ui/react-select'

<Select.Root value={value} onValueChange={setValue}>
  <Select.Trigger className="...">
    <Select.Value placeholder="Select..." />
  </Select.Trigger>
  <Select.Portal>
    <Select.Content>
      <Select.Viewport>
        <Select.Item value="option1">
          <Select.ItemText>Option 1</Select.ItemText>
        </Select.Item>
      </Select.Viewport>
    </Select.Content>
  </Select.Portal>
</Select.Root>
```

## CSS Variables (Tailwind)

The project uses CSS variables for theming:

```css
/* src/app/(frontend)/globals.css */
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --card: 0 0% 100%;
  --card-foreground: 222.2 84% 4.9%;
  --primary: 222.2 47.4% 11.2%;
  --primary-foreground: 210 40% 98%;
  --secondary: 210 40% 96%;
  --muted: 210 40% 96%;
  --accent: 210 40% 96%;
  --destructive: 0 84.2% 60.2%;
  --border: 214.3 31.8% 91.4%;
  --ring: 222.2 84% 4.9%;
}
```

Usage in Tailwind:

```typescript
<div className="bg-background text-foreground">
  <button className="bg-primary text-primary-foreground">
    Primary
  </button>
</div>
```

## Header Component Example

```typescript
// src/components/layout/Header.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { IconTemplate, IconBook2, IconPalette } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const navigation = [
  { name: 'Templates', href: '/templates', icon: IconTemplate },
  { name: 'Brand Portal', href: '/brand', icon: IconBook2 },
  { name: 'Assets', href: '/assets', icon: IconPalette },
]

export function Header() {
  const pathname = usePathname()

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur">
      <div className="container flex h-14 items-center">
        <Link href="/" className="mr-6 flex items-center space-x-2">
          <IconPalette className="h-6 w-6 text-primary" />
          <span className="font-bold">Brand Platform</span>
        </Link>

        <nav className="flex gap-6">
          {navigation.map((item) => {
            const Icon = item.icon
            const isActive = pathname.startsWith(item.href)
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  'flex items-center gap-2 text-sm font-medium transition-colors hover:text-foreground/80',
                  isActive ? 'text-foreground' : 'text-foreground/60'
                )}
              >
                <Icon className="h-4 w-4" />
                {item.name}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
```

## Key Files

- `src/components/ui/button.tsx` - CVA pattern example
- `src/components/ui/card.tsx` - Compound component pattern
- `src/components/ui/stepper.tsx` - Multi-step wizard component
- `src/components/layout/Header.tsx` - Navigation with active states
- `src/components/layout/UserMenu.tsx` - Auth-aware user dropdown
- `src/components/layout/LanguageToggle.tsx` - i18n locale switcher
- `src/components/layout/OfflineIndicator.tsx` - PWA offline status
- `src/components/search/CommandPalette.tsx` - Keyboard shortcuts + fuzzy search
- `src/components/search/SearchTabs.tsx` - Search result tab filtering
- `src/components/search/results/` - 7 typed search result components
- `src/components/brand/BrandSwitcher.tsx` - Brand selection component
- `src/components/brand/start-page/` - Homepage components (Hero, QuickLinks, Announcements, RecentActivity)
- `src/components/assets/AssetDetailModal.tsx` - Asset detail view
- `src/components/admin/RegeneratePreviewButton.tsx` - Template preview regeneration (Payload admin)
- `src/lib/utils.ts` - `cn()` utility function, `throttle`, `debounce`
