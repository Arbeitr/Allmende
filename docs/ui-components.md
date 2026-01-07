# UI Components

Component library and design system for the Brand Platform.

## Stack

- **Radix UI** - Accessible, unstyled primitives
- **Tailwind CSS v4** - Utility-first styling
- **class-variance-authority (CVA)** - Type-safe variant management
- **tailwind-merge** - Intelligent class deduplication
- **Tabler Icons** - 5000+ MIT-licensed icons
- **Sonner** - Toast notifications

## Component Architecture

```
src/components/
├── ui/                    # Base primitives (shadcn/ui style)
│   ├── button.tsx
│   ├── card.tsx
│   ├── dialog.tsx
│   ├── dropdown-menu.tsx
│   ├── input.tsx
│   ├── select.tsx
│   └── ...
├── layout/                # Layout components
│   ├── Header.tsx
│   ├── Footer.tsx
│   ├── Sidebar.tsx
│   └── OfflineIndicator.tsx
├── brand/                 # Brand-specific displays
│   ├── ColorPaletteDisplay.tsx
│   ├── TypographyDisplay.tsx
│   ├── LogoGallery.tsx
│   └── BrandCacheProvider.tsx
├── assets/                # Asset management
│   ├── AssetDetailModal.tsx
│   └── DownloadableAssetsSection.tsx
├── search/                # Search interfaces
│   └── CommandPalette.tsx
├── template-builder/      # Template editor
│   ├── BuilderCanvas.tsx
│   ├── BuilderToolbar.tsx
│   ├── LayersPanel.tsx
│   ├── PropertiesPanel.tsx
│   └── ElementConfigPanel.tsx
└── admin/                 # Payload admin components
    └── RegeneratePreviewButton.tsx
```

## Utility Function: `cn()`

Combines `clsx` and `tailwind-merge` for conditional class composition:

```typescript
// src/lib/utils.ts
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

**Usage:**

```tsx
import { cn } from '@/lib/utils'

<div
  className={cn(
    'rounded-lg p-4',
    isActive && 'bg-blue-500',
    'text-white' // Tailwind merge prevents conflicts
  )}
/>
```

## Base Components (UI)

### Button

Type-safe variants using CVA:

```tsx
// src/components/ui/button.tsx
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-primary/90',
        destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
        outline: 'border border-input bg-background hover:bg-accent',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-accent hover:text-accent-foreground',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
```

**Usage:**

```tsx
<Button variant="default" size="lg">
  Primary Action
</Button>

<Button variant="outline" size="sm">
  <IconDownload className="mr-2 h-4 w-4" />
  Download
</Button>

<Button variant="ghost" size="icon">
  <IconX className="h-4 w-4" />
</Button>
```

### Dialog

Radix UI Dialog with custom styling:

```tsx
// src/components/ui/dialog.tsx
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { IconX } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

const Dialog = DialogPrimitive.Root
const DialogTrigger = DialogPrimitive.Trigger
const DialogPortal = DialogPrimitive.Portal

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-black/80 data-[state=open]:animate-in data-[state=closed]:animate-out',
      className
    )}
    {...props}
  />
))

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg duration-200',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100">
        <IconX className="h-4 w-4" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPortal>
))

export { Dialog, DialogTrigger, DialogContent }
```

**Usage:**

```tsx
<Dialog>
  <DialogTrigger asChild>
    <Button>Open Dialog</Button>
  </DialogTrigger>
  <DialogContent>
    <DialogHeader>
      <DialogTitle>Edit Template</DialogTitle>
      <DialogDescription>Make changes to your template here.</DialogDescription>
    </DialogHeader>
    <form onSubmit={handleSubmit}>
      {/* Form fields */}
    </form>
  </DialogContent>
</Dialog>
```

### Card

Flexible card component:

```tsx
// src/components/ui/card.tsx
import { cn } from '@/lib/utils'

const Card = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('rounded-lg border bg-card text-card-foreground shadow-sm', className)}
    {...props}
  />
))

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('flex flex-col space-y-1.5 p-6', className)} {...props} />
))

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('p-6 pt-0', className)} {...props} />
))

export { Card, CardHeader, CardContent, CardTitle, CardDescription, CardFooter }
```

**Usage:**

```tsx
<Card>
  <CardHeader>
    <CardTitle>Template Name</CardTitle>
    <CardDescription>Instagram Post • 1080x1080</CardDescription>
  </CardHeader>
  <CardContent>
    <img src={thumbnail} alt="Template preview" />
  </CardContent>
  <CardFooter>
    <Button>Use Template</Button>
  </CardFooter>
</Card>
```

## Brand Components

### ColorPaletteDisplay

Display brand colors with accessibility info:

```tsx
// src/components/brand/ColorPaletteDisplay.tsx
import { cn } from '@/lib/utils'
import type { ColorPalette } from '@/payload-types'

interface Props {
  palette: ColorPalette
}

export function ColorPaletteDisplay({ palette }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">{palette.name}</h3>
        {palette.description && (
          <p className="text-sm text-muted-foreground">{palette.description}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
        {palette.colors?.map((color, i) => (
          <div key={i} className="space-y-2">
            <div
              className="aspect-square rounded-lg border shadow-sm"
              style={{ backgroundColor: color.hex }}
            />
            <div className="space-y-1">
              <p className="text-sm font-medium">{color.name}</p>
              <p className="font-mono text-xs text-muted-foreground">{color.hex}</p>
              {color.usage && (
                <p className="text-xs capitalize text-muted-foreground">{color.usage}</p>
              )}
              {color.contrastRatio && (
                <p className="text-xs text-muted-foreground">
                  Contrast: {color.contrastRatio}:1
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
```

### TypographyDisplay

Show typography specifications:

```tsx
// src/components/brand/TypographyDisplay.tsx
import type { TypographySpec } from '@/payload-types'

interface Props {
  spec: TypographySpec
}

export function TypographyDisplay({ spec }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-semibold">{spec.name}</h3>
        <p className="font-mono text-sm text-muted-foreground">{spec.fontFamily}</p>
      </div>

      {/* Font Variants */}
      {spec.variants && spec.variants.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium">Available Weights</h4>
          <div className="flex flex-wrap gap-2">
            {spec.variants.map((variant, i) => (
              <div
                key={i}
                className="rounded-md border px-3 py-2"
                style={{
                  fontFamily: spec.fontFamily,
                  fontWeight: variant.weight,
                  fontStyle: variant.style,
                }}
              >
                {variant.weight} {variant.style}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Type Scale */}
      {spec.typescale && spec.typescale.length > 0 && (
        <div>
          <h4 className="mb-3 text-sm font-medium">Type Scale</h4>
          <div className="space-y-4">
            {spec.typescale.map((scale, i) => (
              <div key={i}>
                <p className="mb-1 text-xs text-muted-foreground">{scale.level}</p>
                <p
                  style={{
                    fontFamily: spec.fontFamily,
                    fontSize: `${scale.size}px`,
                    lineHeight: scale.lineHeight,
                    letterSpacing: `${scale.letterSpacing}px`,
                  }}
                >
                  The quick brown fox jumps over the lazy dog
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
```

## Template Builder Components

### BuilderCanvas

Fabric.js canvas wrapper:

```tsx
// src/components/template-builder/BuilderCanvas.tsx
'use client'

import { useEffect, useRef } from 'react'
import { Canvas } from 'fabric'
import { useBuilder } from './BuilderContext'

export function BuilderCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { setCanvas, template } = useBuilder()

  useEffect(() => {
    if (!canvasRef.current) return

    const fabricCanvas = new Canvas(canvasRef.current, {
      width: template.format?.width || 800,
      height: template.format?.height || 600,
      backgroundColor: '#ffffff',
      preserveObjectStacking: true,
    })

    setCanvas(fabricCanvas)

    return () => {
      fabricCanvas.dispose()
    }
  }, [])

  return (
    <div className="flex h-full items-center justify-center bg-gray-100 p-8">
      <canvas ref={canvasRef} className="shadow-xl" />
    </div>
  )
}
```

### LayersPanel

Display and manage canvas objects:

```tsx
// src/components/template-builder/LayersPanel.tsx
'use client'

import { IconEye, IconEyeOff, IconLock, IconTrash } from '@tabler/icons-react'
import { useBuilder } from './BuilderContext'
import { Button } from '@/components/ui/button'

export function LayersPanel() {
  const { canvas, selectedObject, setSelectedObject } = useBuilder()
  const objects = canvas?.getObjects() || []

  const handleToggleVisibility = (obj: FabricObject) => {
    obj.set({ visible: !obj.visible })
    canvas?.requestRenderAll()
  }

  const handleDelete = (obj: FabricObject) => {
    canvas?.remove(obj)
    canvas?.requestRenderAll()
  }

  return (
    <div className="flex h-full flex-col border-l bg-background">
      <div className="border-b p-4">
        <h3 className="font-semibold">Layers</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {objects.map((obj, i) => {
          const isSelected = selectedObject === obj
          const isLocked = obj.lockMovementX || obj.lockMovementY

          return (
            <div
              key={i}
              onClick={() => setSelectedObject(obj)}
              className={cn(
                'mb-1 flex items-center gap-2 rounded-md p-2 hover:bg-accent',
                isSelected && 'bg-accent'
              )}
            >
              <span className="flex-1 truncate text-sm">
                {obj.name || `${obj.type} ${i + 1}`}
              </span>

              {isLocked && <IconLock className="h-4 w-4 text-muted-foreground" />}

              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation()
                  handleToggleVisibility(obj)
                }}
              >
                {obj.visible ? (
                  <IconEye className="h-4 w-4" />
                ) : (
                  <IconEyeOff className="h-4 w-4" />
                )}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={(e) => {
                  e.stopPropagation()
                  handleDelete(obj)
                }}
              >
                <IconTrash className="h-4 w-4" />
              </Button>
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

## Icons

Using Tabler Icons:

```tsx
import {
  IconDownload,
  IconUpload,
  IconTrash,
  IconEdit,
  IconCheck,
  IconX,
  IconPlus,
  IconMinus,
  IconSearch,
} from '@tabler/icons-react'

<Button>
  <IconDownload className="mr-2 h-4 w-4" />
  Download
</Button>
```

**Common Sizes:**
- `h-4 w-4` - Inline with text, button icons
- `h-5 w-5` - Slightly larger, standalone
- `h-6 w-6` - Section headers
- `h-8 w-8` - Large buttons, feature icons

## Toasts (Sonner)

```tsx
import { toast } from 'sonner'

// Success
toast.success('Template saved successfully')

// Error
toast.error('Failed to save template')

// Info
toast.info('Changes will sync when online')

// Warning
toast.warning('You are offline')

// Loading
const loadingToast = toast.loading('Saving template...')
// Later:
toast.success('Saved!', { id: loadingToast })

// With action
toast('Brand updated', {
  action: {
    label: 'Undo',
    onClick: () => handleUndo(),
  },
})
```

## Tailwind CSS Patterns

### Responsive Design

```tsx
<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
  {/* Cards */}
</div>
```

### Dark Mode

```tsx
<div className="bg-white text-black dark:bg-black dark:text-white">
  Content
</div>
```

### Animations

```tsx
<div className="transition-all duration-200 hover:scale-105 hover:shadow-lg">
  Interactive Card
</div>
```

### Custom Properties

```css
/* app/globals.css */
@layer base {
  :root {
    --background: 0 0% 100%;
    --foreground: 222.2 84% 4.9%;
    --primary: 262 83% 58%;
    --primary-foreground: 210 40% 98%;
    --secondary: 210 40% 96.1%;
    --accent: 210 40% 96.1%;
    --destructive: 0 84.2% 60.2%;
    --border: 214.3 31.8% 91.4%;
    --radius: 0.5rem;
  }

  .dark {
    --background: 222.2 84% 4.9%;
    --foreground: 210 40% 98%;
    /* ... */
  }
}
```

## Form Patterns

### Controlled Forms

```tsx
'use client'

import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import * as z from 'zod'

const formSchema = z.object({
  name: z.string().min(1, 'Required'),
  email: z.string().email('Invalid email'),
})

export function MyForm() {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: '', email: '' },
  })

  const onSubmit = (data: z.infer<typeof formSchema>) => {
    console.log(data)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Name</FormLabel>
              <FormControl>
                <Input placeholder="Enter name" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <Button type="submit">Submit</Button>
      </form>
    </Form>
  )
}
```

## Performance Tips

1. **Lazy Load Heavy Components**: Use `dynamic()` for Fabric.js canvas
2. **Memoize Expensive Computations**: Use `useMemo` for complex calculations
3. **Virtualize Long Lists**: Use `@tanstack/react-virtual` for large datasets
4. **Optimize Images**: Use Next.js `<Image>` component
5. **Debounce/Throttle**: Use helpers from `@/lib/utils`

## Accessibility

- All interactive elements keyboard accessible
- Proper ARIA labels and roles
- Focus indicators visible
- Color contrast meets WCAG AA
- Screen reader friendly

## Related Documentation

- [Template System](./template-system.md) - Builder components
- [Collections](./collections.md) - Data structure
- [Frontend Patterns](../.github/instructions/frontend-patterns.instructions.md) - React patterns
