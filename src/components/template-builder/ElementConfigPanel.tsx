'use client'

import { useState, useEffect } from 'react'
import { useTranslations } from 'next-intl'
import { IconLock, IconLockOpen, IconPencil, IconPencilOff } from '@tabler/icons-react'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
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
  { id: 'delete', labelKey: 'delete' },
] as const

export function ElementConfigPanel() {
  const t = useTranslations('templateBuilder.builder.elementConfig')
  const { canvas, selectedObjectId, elementConfigs, setElementConfig, setHasUnsavedChanges } =
    useBuilder()

  const [localConfig, setLocalConfig] = useState<ElementConfig | null>(null)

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
      // Default: locked element
      setLocalConfig({
        type: 'locked',
      })
    }
  }, [selectedObjectId, elementConfigs])

  const updateConfig = (updates: Partial<ElementConfig>) => {
    if (!selectedObjectId || !localConfig) return

    const newConfig = { ...localConfig, ...updates }
    setLocalConfig(newConfig)
    setElementConfig(selectedObjectId, newConfig)
    setHasUnsavedChanges(true)
  }

  const togglePermission = (permission: (typeof PERMISSION_OPTIONS)[number]['id']) => {
    if (!localConfig || localConfig.type !== 'editable') return

    const currentPermissions = localConfig.permissions || []
    const newPermissions = currentPermissions.includes(permission)
      ? currentPermissions.filter((p) => p !== permission)
      : [...currentPermissions, permission]

    updateConfig({ permissions: newPermissions })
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
                          id={permission.id}
                          checked={localConfig.permissions?.includes(permission.id) || false}
                          onCheckedChange={() => togglePermission(permission.id)}
                        />
                        <label htmlFor={permission.id} className="text-sm">
                          {t(`permissionLabels.${permission.labelKey}`)}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>

                <Separator />

                {/* Constraints */}
                <div className="space-y-4">
                  <Label className="text-sm font-medium">{t('constraints')}</Label>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm">{t('required')}</Label>
                      <Switch
                        checked={localConfig.constraints?.required || false}
                        onCheckedChange={(checked) =>
                          updateConfig({
                            constraints: { ...localConfig.constraints, required: checked },
                          })
                        }
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('minWidth')}</Label>
                      <Input
                        type="number"
                        value={localConfig.constraints?.minWidth || ''}
                        onChange={(e) =>
                          updateConfig({
                            constraints: {
                              ...localConfig.constraints,
                              minWidth: e.target.value ? parseInt(e.target.value) : undefined,
                            },
                          })
                        }
                        placeholder={t('placeholders.noMinimum')}
                        className="h-8"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('maxWidth')}</Label>
                      <Input
                        type="number"
                        value={localConfig.constraints?.maxWidth || ''}
                        onChange={(e) =>
                          updateConfig({
                            constraints: {
                              ...localConfig.constraints,
                              maxWidth: e.target.value ? parseInt(e.target.value) : undefined,
                            },
                          })
                        }
                        placeholder={t('placeholders.noMaximum')}
                        className="h-8"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('minHeight')}</Label>
                      <Input
                        type="number"
                        value={localConfig.constraints?.minHeight || ''}
                        onChange={(e) =>
                          updateConfig({
                            constraints: {
                              ...localConfig.constraints,
                              minHeight: e.target.value ? parseInt(e.target.value) : undefined,
                            },
                          })
                        }
                        placeholder={t('placeholders.noMinimum')}
                        className="h-8"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('maxHeight')}</Label>
                      <Input
                        type="number"
                        value={localConfig.constraints?.maxHeight || ''}
                        onChange={(e) =>
                          updateConfig({
                            constraints: {
                              ...localConfig.constraints,
                              maxHeight: e.target.value ? parseInt(e.target.value) : undefined,
                            },
                          })
                        }
                        placeholder={t('placeholders.noMaximum')}
                        className="h-8"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">{t('maxCharacters')}</Label>
                      <Input
                        type="number"
                        value={localConfig.constraints?.maxCharacters || ''}
                        onChange={(e) =>
                          updateConfig({
                            constraints: {
                              ...localConfig.constraints,
                              maxCharacters: e.target.value ? parseInt(e.target.value) : undefined,
                            },
                          })
                        }
                        placeholder={t('placeholders.noLimit')}
                        className="h-8"
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                {/* Allowed Colors */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">{t('allowedColors')}</Label>
                  <p className="text-xs text-muted-foreground">{t('allowedColorsHint')}</p>
                  <Input
                    placeholder="#FF0000, #00FF00, #0000FF"
                    value={localConfig.constraints?.allowedColors?.join(', ') || ''}
                    onChange={(e) =>
                      updateConfig({
                        constraints: {
                          ...localConfig.constraints,
                          allowedColors: e.target.value
                            ? e.target.value.split(',').map((c) => c.trim())
                            : undefined,
                        },
                      })
                    }
                    className="h-8"
                  />
                </div>

                {/* Allowed Fonts */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">{t('allowedFonts')}</Label>
                  <p className="text-xs text-muted-foreground">{t('allowedFontsHint')}</p>
                  <Input
                    placeholder="Arial, Helvetica, Roboto"
                    value={localConfig.constraints?.allowedFonts?.join(', ') || ''}
                    onChange={(e) =>
                      updateConfig({
                        constraints: {
                          ...localConfig.constraints,
                          allowedFonts: e.target.value
                            ? e.target.value.split(',').map((f) => f.trim())
                            : undefined,
                        },
                      })
                    }
                    className="h-8"
                  />
                </div>
              </TabsContent>

              <TabsContent value="locked" className="mt-4">
                <div className="rounded-md border bg-amber-50 p-3 text-sm text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  {t('lockedDescription')}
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
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  )
}
