'use client'

import { useState, useEffect, useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  IconLock,
  IconPencil,
  IconPalette,
  IconTypography,
  IconTextSize,
} from '@tabler/icons-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useBuilder, type ElementConfig } from './BuilderContext'

const PERMISSION_OPTIONS = [
  { id: 'move', labelKey: 'move' },
  { id: 'resize', labelKey: 'resize' },
  { id: 'rotate', labelKey: 'rotate' },
  { id: 'editText', labelKey: 'editText' },
  { id: 'changeColor', labelKey: 'changeColor' },
  { id: 'changeFont', labelKey: 'changeFont' },
  { id: 'delete', labelKey: 'delete' },
] as const

export function ElementConfigPanel() {
  const t = useTranslations('templateBuilder.builder.elementConfig')
  const {
    canvas,
    selectedObjectId,
    elementConfigs,
    setElementConfig,
    setHasUnsavedChanges,
    colorPalettes,
    typographySpecs,
  } = useBuilder()

  const [localConfig, setLocalConfig] = useState<ElementConfig | null>(null)

  // Detect element type from canvas object
  const elementType = useMemo(() => {
    if (!canvas || !selectedObjectId) return 'shape'
    const obj = canvas.getObjects().find((o) => (o as any).name === selectedObjectId)
    if (!obj) return 'shape'
    if (obj.type === 'textbox' || obj.type === 'i-text' || obj.type === 'text') return 'text'
    if (obj.type === 'image') return 'image'
    if (obj.type === 'group') return 'group'
    return 'shape'
  }, [canvas, selectedObjectId])

  // Load config when selection changes
  useEffect(() => {
    if (!selectedObjectId) {
      setLocalConfig(null)
      return
    }

    const existing = elementConfigs[selectedObjectId]
    if (existing) {
      setLocalConfig(existing)
    } else {
      setLocalConfig({ type: 'locked' })
    }
  }, [selectedObjectId, elementConfigs])

  const updateConfig = (updates: Partial<ElementConfig>) => {
    if (!selectedObjectId || !localConfig) return

    const newConfig = { ...localConfig, ...updates }
    setLocalConfig(newConfig)
    setElementConfig(selectedObjectId, newConfig)
    setHasUnsavedChanges(true)
  }

  const togglePermission = (permission: string) => {
    if (!localConfig || localConfig.type !== 'editable') return

    const currentPermissions = localConfig.permissions || []
    const newPermissions = currentPermissions.includes(permission)
      ? currentPermissions.filter((p) => p !== permission)
      : [...currentPermissions, permission]

    updateConfig({ permissions: newPermissions })
  }

  const toggleAllowedColor = (paletteId: string) => {
    if (!localConfig) return
    const current = localConfig.constraints?.allowedColors || []
    const next = current.includes(paletteId)
      ? current.filter((c) => c !== paletteId)
      : [...current, paletteId]

    updateConfig({
      constraints: { ...localConfig.constraints, allowedColors: next.length ? next : undefined },
    })
  }

  const toggleAllowedFont = (specId: string) => {
    if (!localConfig) return
    const current = localConfig.constraints?.allowedFonts || []
    const next = current.includes(specId)
      ? current.filter((f) => f !== specId)
      : [...current, specId]

    updateConfig({
      constraints: { ...localConfig.constraints, allowedFonts: next.length ? next : undefined },
    })
  }

  if (!selectedObjectId || !localConfig) {
    return (
      <div className="flex h-full flex-col">
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">{t('title')}</h3>
        </div>
        <div className="flex flex-1 items-center justify-center p-4 text-center text-sm text-muted-foreground">
          {t('noSelection')}
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <h3 className="font-semibold">{t('title')}</h3>
        <p className="text-xs text-muted-foreground">{t('description')}</p>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-6 p-4">
          {/* Element Identity */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">Element</Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                {elementType}
              </Badge>
              <span className="truncate text-xs text-muted-foreground">{selectedObjectId}</span>
            </div>
          </div>

          <Separator />

          {/* Element Type Toggle */}
          <div className="space-y-3">
            <Label className="text-sm font-medium">{t('elementType')}</Label>
            <Tabs
              value={localConfig.type}
              onValueChange={(v) => updateConfig({ type: v as 'editable' | 'locked' })}
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="editable" className="gap-2">
                  <IconPencil className="h-4 w-4" />
                  {t('editable')}
                </TabsTrigger>
                <TabsTrigger value="locked" className="gap-2">
                  <IconLock className="h-4 w-4" />
                  {t('locked')}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="editable" className="mt-4 space-y-4">
                <div className="rounded-md border bg-blue-50 p-3 text-sm text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                  {t('editableDescription')}
                </div>

                {/* Permissions */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">{t('permissions')}</Label>
                  <div className="space-y-2">
                    {PERMISSION_OPTIONS.map((permission) => (
                      <div key={permission.id} className="flex items-center gap-2">
                        <Checkbox
                          id={`perm-${permission.id}`}
                          checked={localConfig.permissions?.includes(permission.id) || false}
                          onCheckedChange={() => togglePermission(permission.id)}
                        />
                        <label htmlFor={`perm-${permission.id}`} className="text-sm">
                          {t(`permissionLabels.${permission.labelKey}`)}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Color Constraints */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconPalette className="h-4 w-4 text-muted-foreground" />
                    <Label className="text-sm font-medium">{t('allowedColors')}</Label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {localConfig.constraints?.allowedColors?.length
                      ? `${localConfig.constraints.allowedColors.length} palette(s) selected`
                      : 'All colors allowed'}
                  </p>
                  {colorPalettes.length > 0 ? (
                    <div className="space-y-2">
                      {colorPalettes.map((palette) => (
                        <div
                          key={palette.id}
                          className="flex items-center gap-2 rounded-md border p-2"
                        >
                          <Checkbox
                            id={`color-${palette.id}`}
                            checked={
                              localConfig.constraints?.allowedColors?.includes(
                                String(palette.id),
                              ) || false
                            }
                            onCheckedChange={() => toggleAllowedColor(String(palette.id))}
                          />
                          <label
                            htmlFor={`color-${palette.id}`}
                            className="flex flex-1 items-center gap-2 text-sm"
                          >
                            <div className="flex gap-0.5">
                              {(palette.colors || []).slice(0, 5).map((c, i) => (
                                <div
                                  key={i}
                                  className="h-4 w-4 rounded-sm border"
                                  style={{
                                    backgroundColor:
                                      typeof c === 'object' && c !== null && 'hex' in c
                                        ? (c as any).hex
                                        : '#ccc',
                                  }}
                                />
                              ))}
                            </div>
                            <span className="truncate">{palette.name}</span>
                          </label>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-muted-foreground">
                      No color palettes available for this brand
                    </p>
                  )}
                </div>

                <Separator />

                {/* Font Constraints */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <IconTypography className="h-4 w-4 text-muted-foreground" />
                    <Label className="text-sm font-medium">{t('allowedFonts')}</Label>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {localConfig.constraints?.allowedFonts?.length
                      ? `${localConfig.constraints.allowedFonts.length} font(s) selected`
                      : 'All fonts allowed'}
                  </p>
                  {typographySpecs.length > 0 ? (
                    <div className="space-y-2">
                      {typographySpecs.map((spec) => (
                        <div
                          key={spec.id}
                          className="flex items-center gap-2 rounded-md border p-2"
                        >
                          <Checkbox
                            id={`font-${spec.id}`}
                            checked={
                              localConfig.constraints?.allowedFonts?.includes(String(spec.id)) ||
                              false
                            }
                            onCheckedChange={() => toggleAllowedFont(String(spec.id))}
                          />
                          <label
                            htmlFor={`font-${spec.id}`}
                            className="flex flex-1 flex-col text-sm"
                          >
                            <span className="font-medium">{spec.name}</span>
                            {spec.fontFamily && (
                              <span className="text-xs text-muted-foreground">
                                {spec.fontFamily}
                              </span>
                            )}
                          </label>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs italic text-muted-foreground">
                      No typography specs available for this brand
                    </p>
                  )}
                </div>

                {/* Text-specific constraints */}
                {elementType === 'text' && (
                  <>
                    <Separator />
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <IconTextSize className="h-4 w-4 text-muted-foreground" />
                        <Label className="text-sm font-medium">Text Limits</Label>
                      </div>

                      <div className="space-y-2">
                        <div className="space-y-1.5">
                          <Label className="text-xs">{t('maxCharacters')}</Label>
                          <Input
                            type="number"
                            value={localConfig.constraints?.maxCharacters || ''}
                            onChange={(e) =>
                              updateConfig({
                                constraints: {
                                  ...localConfig.constraints,
                                  maxCharacters: e.target.value
                                    ? parseInt(e.target.value)
                                    : undefined,
                                },
                              })
                            }
                            placeholder={t('placeholders.noLimit')}
                            className="h-8"
                            min={1}
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1.5">
                            <Label className="text-xs">Min Font Size</Label>
                            <Input
                              type="number"
                              value={localConfig.constraints?.minFontSize || ''}
                              onChange={(e) =>
                                updateConfig({
                                  constraints: {
                                    ...localConfig.constraints,
                                    minFontSize: e.target.value
                                      ? parseInt(e.target.value)
                                      : undefined,
                                  },
                                })
                              }
                              placeholder="8"
                              className="h-8"
                              min={1}
                              max={999}
                            />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs">Max Font Size</Label>
                            <Input
                              type="number"
                              value={localConfig.constraints?.maxFontSize || ''}
                              onChange={(e) =>
                                updateConfig({
                                  constraints: {
                                    ...localConfig.constraints,
                                    maxFontSize: e.target.value
                                      ? parseInt(e.target.value)
                                      : undefined,
                                  },
                                })
                              }
                              placeholder="120"
                              className="h-8"
                              min={1}
                              max={999}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>

              <TabsContent value="locked" className="mt-4 space-y-4">
                <div className="rounded-md border bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {t('lockedDescription')}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Lock Reason (shown to users)</Label>
                  <Input
                    value={localConfig.lockReason || ''}
                    onChange={(e) => updateConfig({ lockReason: e.target.value || undefined })}
                    placeholder="e.g., Brand logo - do not modify"
                    className="h-8"
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Current Config Summary */}
          <Separator />
          <div className="space-y-2">
            <Label className="text-sm font-medium">{t('summary')}</Label>
            <div className="flex flex-wrap gap-1">
              <Badge variant={localConfig.type === 'editable' ? 'default' : 'secondary'}>
                {localConfig.type === 'editable' ? (
                  <>
                    <IconPencil className="mr-1 h-3 w-3" />
                    {t('editable')}
                  </>
                ) : (
                  <>
                    <IconLock className="mr-1 h-3 w-3" />
                    {t('locked')}
                  </>
                )}
              </Badge>
              {localConfig.type === 'editable' && localConfig.permissions?.length ? (
                localConfig.permissions.map((p) => (
                  <Badge key={p} variant="outline" className="text-xs">
                    {p}
                  </Badge>
                ))
              ) : localConfig.type === 'editable' ? (
                <Badge variant="outline" className="text-xs text-muted-foreground">
                  {t('noPermissions')}
                </Badge>
              ) : null}
              {localConfig.type === 'editable' &&
                (localConfig.constraints?.allowedColors?.length ?? 0) > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {localConfig.constraints!.allowedColors!.length} color palette(s)
                  </Badge>
                )}
              {localConfig.type === 'editable' &&
                (localConfig.constraints?.allowedFonts?.length ?? 0) > 0 && (
                  <Badge variant="outline" className="text-xs">
                    {localConfig.constraints!.allowedFonts!.length} font(s)
                  </Badge>
                )}
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
