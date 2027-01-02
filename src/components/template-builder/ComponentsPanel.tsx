'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { IconSearch, IconPlus, IconLayoutGrid } from '@tabler/icons-react'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useBuilder } from './BuilderContext'
import { centerOnTemplate } from '@/lib/canvas/placement'
import type { ComponentLibrary, Media as MediaType } from '@/payload-types'

interface ComponentsPanelProps {
  brandId?: number | string
}

const CATEGORY_LABELS: Record<string, string> = {
  header: 'Header',
  footer: 'Footer',
  card: 'Card',
  button: 'Button',
  social: 'Social',
  custom: 'Custom',
}

const componentObjectName = (componentId: number | string) =>
  `component-${componentId}-${Date.now()}`

export function ComponentsPanel({ brandId }: ComponentsPanelProps) {
  const t = useTranslations('templateBuilder.builder')
  const { canvas, refreshObjects, setHasUnsavedChanges } = useBuilder()
  const [loaded, setLoaded] = useState<{
    brandId: number | string
    components: ComponentLibrary[]
  } | null>(null)
  const components = loaded && loaded.brandId === brandId ? loaded.components : []
  const isLoading = !!brandId && loaded?.brandId !== brandId
  const [search, setSearch] = useState('')

  // Fetch brand components
  useEffect(() => {
    if (!brandId) return

    const fetchComponents = async () => {
      let docs: ComponentLibrary[] = []
      try {
        const res = await fetch(
          `/api/component-libraries?where[brand][equals]=${brandId}&limit=100&sort=category`,
        )
        if (res.ok) {
          const data = await res.json()
          docs = data.docs || []
        }
      } catch (err) {
        console.error('Failed to fetch components:', err)
      }
      setLoaded({ brandId, components: docs })
    }

    fetchComponents()
  }, [brandId])

  const handleAddComponent = async (component: ComponentLibrary) => {
    if (!canvas || !component.canvasData) return

    try {
      const { Group, util } = await import('fabric')

      const groupData = component.canvasData as Record<string, unknown>
      const childData = (groupData.objects as Record<string, unknown>[]) || []

      // Enliven child objects, then wrap in an interactive Group
      const children = (await util.enlivenObjects(childData)) as import('fabric').FabricObject[]
      const group = new Group(children, {
        subTargetCheck: true, // Allow clicking children inside the group
      })

      // Set a unique name linking back to the component
      ;(group as any).name = componentObjectName(component.id)
      ;(group as any).componentId = component.id

      // Center on canvas
      centerOnTemplate(group, {
        width: canvas.getWidth() / canvas.getZoom(),
        height: canvas.getHeight() / canvas.getZoom(),
      })

      canvas.add(group)
      canvas.setActiveObject(group)
      canvas.renderAll()
      refreshObjects()
      setHasUnsavedChanges(true)
    } catch (err) {
      console.error('Failed to add component:', err)
    }
  }

  // Filter and group by category
  const filtered = components.filter((c) =>
    search ? c.name.toLowerCase().includes(search.toLowerCase()) : true,
  )

  const grouped = filtered.reduce<Record<string, ComponentLibrary[]>>((acc, comp) => {
    const cat = comp.category || 'custom'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(comp)
    return acc
  }, {})

  if (!brandId) {
    return (
      <div className="flex flex-col items-center justify-center p-6 text-center text-sm text-muted-foreground">
        <IconLayoutGrid className="mb-2 h-8 w-8 opacity-50" />
        <p>{t('noComponents')}</p>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      {/* Search */}
      <div className="border-b p-3">
        <div className="relative">
          <IconSearch className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={t('searchComponents')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      {/* Components grid */}
      <ScrollArea className="flex-1">
        {isLoading ? (
          <div className="flex items-center justify-center p-6">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : Object.keys(grouped).length === 0 ? (
          <div className="p-6 text-center text-sm text-muted-foreground">
            {search ? t('noSearchResults') : t('noComponents')}
          </div>
        ) : (
          <div className="p-3">
            {Object.entries(grouped).map(([category, items]) => (
              <div key={category} className="mb-4">
                <h4 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {CATEGORY_LABELS[category] || category}
                </h4>
                <div className="grid grid-cols-2 gap-2">
                  {items.map((comp) => {
                    const thumb =
                      comp.thumbnail && typeof comp.thumbnail === 'object'
                        ? (comp.thumbnail as MediaType)
                        : null

                    return (
                      <button
                        key={comp.id}
                        onClick={() => handleAddComponent(comp)}
                        className="group relative flex flex-col items-center rounded-md border bg-muted/30 p-2 transition-colors hover:border-primary/50 hover:bg-muted/60"
                      >
                        {/* Thumbnail */}
                        <div className="mb-1.5 flex h-16 w-full items-center justify-center overflow-hidden rounded bg-background">
                          {thumb?.url ? (
                            <img
                              src={thumb.url}
                              alt={comp.name}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <IconLayoutGrid className="h-6 w-6 text-muted-foreground/50" />
                          )}
                        </div>
                        {/* Name */}
                        <span className="w-full truncate text-center text-[11px] text-muted-foreground group-hover:text-foreground">
                          {comp.name}
                        </span>
                        {/* Add overlay */}
                        <div className="absolute inset-0 flex items-center justify-center rounded-md bg-primary/10 opacity-0 transition-opacity group-hover:opacity-100">
                          <IconPlus className="h-5 w-5 text-primary" />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
