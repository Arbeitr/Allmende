import * as TablerIcons from '@tabler/icons-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import type { Brand } from '@/payload-types'

type BrandValue = NonNullable<Brand['values']>[number]

interface ValuesGridProps {
  values: BrandValue[]
}

// Dynamic icon lookup from Tabler icons
function getIcon(iconName: string | null | undefined) {
  if (!iconName) return null
  
  // Convert icon name to PascalCase component name (e.g., "heart" -> "IconHeart")
  const pascalCase = iconName
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join('')
  const componentName = `Icon${pascalCase}`
  
  const IconComponent = (TablerIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[componentName]
  
  if (!IconComponent) {
    // Fallback to a default icon
    return TablerIcons.IconSparkles
  }
  
  return IconComponent
}

export function ValuesGrid({ values }: ValuesGridProps) {
  if (!values || values.length === 0) {
    return null
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {values.map((value, index) => {
        const IconComponent = getIcon(value.icon)
        
        return (
          <Card key={index} className="transition-colors hover:bg-muted/50">
            <CardHeader className="pb-2">
              <div className="flex items-center gap-3">
                {IconComponent && (
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                    <IconComponent className="h-5 w-5 text-primary" />
                  </div>
                )}
                <CardTitle className="text-base">{value.title}</CardTitle>
              </div>
            </CardHeader>
            {value.description && (
              <CardContent>
                <CardDescription className="text-sm">
                  {value.description}
                </CardDescription>
              </CardContent>
            )}
          </Card>
        )
      })}
    </div>
  )
}
