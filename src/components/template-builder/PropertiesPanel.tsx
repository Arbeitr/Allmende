'use client'

import { useState, useEffect, useCallback } from 'react'
import { Color, type FabricObject } from 'fabric'
import { useTranslations } from 'next-intl'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useBuilder } from './BuilderContext'
import type { ColorPalette, TypographySpec } from '@/payload-types'

interface PropertiesPanelProps {
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
}

const BUILTIN_FONTS = ['Arial', 'Times New Roman', 'Georgia', 'Verdana', 'Courier New']

// <input type="color"> only accepts #rrggbb; Fabric may store rgb(), names or gradients
function toHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string' || !value) return fallback
  return `#${new Color(value).toHex()}`.toLowerCase()
}

export function PropertiesPanel({ colorPalettes, typographySpecs }: PropertiesPanelProps) {
  const t = useTranslations('templateBuilder.builder.properties')
  const {
    canvas,
    selectedObjectId,
    setHasUnsavedChanges,
    backgroundColor,
    updateBackgroundColor,
    captureHistory,
  } = useBuilder()

  // Store previous background color for transparent toggle
  const [previousBackgroundColor, setPreviousBackgroundColor] = useState<string>('#ffffff')

  // Update stored color when background changes (but not to null)
  useEffect(() => {
    if (backgroundColor !== null) {
      setPreviousBackgroundColor(backgroundColor)
    }
  }, [backgroundColor])

  // Local state for properties
  const [properties, setProperties] = useState<{
    left: number
    top: number
    width: number
    height: number
    scaleX: number
    scaleY: number
    angle: number
    opacity: number
    fill: string
    stroke: string
    strokeWidth: number
    objectType: string
    // Text properties
    text?: string
    fontSize?: number
    fontFamily?: string
    fontWeight?: string
    textAlign?: string
  } | null>(null)

  // Get all colors from palettes
  const allColors = colorPalettes.flatMap(
    (palette) => palette.colors?.map((c) => ({ hex: c.hex, name: c.name })) || [],
  )

  // Get font families from typography specs (deduplicated, excluding built-ins listed separately)
  const fontFamilies = Array.from(
    new Set(typographySpecs.map((spec) => spec.fontFamily).filter(Boolean) as string[]),
  ).filter((font) => !BUILTIN_FONTS.includes(font))

  // Track if transparent is selected
  const isTransparent = backgroundColor === null

  // Recursively find an object by name, searching inside groups
  const findObjectByName = useCallback(
    (name: string): FabricObject | undefined => {
      if (!canvas) return undefined
      const search = (objects: FabricObject[]): FabricObject | undefined => {
        for (const obj of objects) {
          if ((obj as any).name === name) return obj
          if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
            const found = search((obj as any)._objects)
            if (found) return found
          }
        }
        return undefined
      }
      return search(canvas.getObjects())
    },
    [canvas],
  )

  // Update local state when selection changes
  useEffect(() => {
    if (!canvas || !selectedObjectId) {
      setProperties(null)
      return
    }

    const obj = findObjectByName(selectedObjectId)
    if (!obj) {
      setProperties(null)
      return
    }

    const updateProps = () => {
      const scaleX = obj.scaleX || 1
      const scaleY = obj.scaleY || 1

      // For text elements, calculate effective font size (fontSize * scale)
      const baseFontSize = (obj as any).fontSize || 16
      const effectiveFontSize = Math.round(baseFontSize * scaleY)

      setProperties({
        left: Math.round(obj.left || 0),
        top: Math.round(obj.top || 0),
        width: Math.round((obj.width || 0) * scaleX),
        height: Math.round((obj.height || 0) * scaleY),
        scaleX,
        scaleY,
        angle: Math.round(obj.angle || 0),
        opacity: Math.round((obj.opacity || 1) * 100),
        fill: toHexColor(obj.fill, '#000000'),
        stroke: toHexColor(obj.stroke, ''),
        strokeWidth: obj.strokeWidth || 0,
        objectType: (obj.type || '').toLowerCase(),
        // Text specific - show effective font size
        text: (obj as any).text,
        fontSize: effectiveFontSize,
        fontFamily: (obj as any).fontFamily,
        fontWeight: (obj as any).fontWeight,
        textAlign: (obj as any).textAlign,
      })
    }

    updateProps()

    // Listen for object changes
    const handleModified = () => updateProps()
    obj.on('modified', handleModified)
    obj.on('moving', handleModified)
    obj.on('scaling', handleModified)
    obj.on('rotating', handleModified)

    return () => {
      obj.off('modified', handleModified)
      obj.off('moving', handleModified)
      obj.off('scaling', handleModified)
      obj.off('rotating', handleModified)
    }
  }, [canvas, selectedObjectId, findObjectByName])

  const updateProperty = useCallback(
    (key: string, value: number | string) => {
      if (!canvas || !selectedObjectId) return

      const obj = findObjectByName(selectedObjectId)
      if (!obj) return

      // Handle special cases
      if (key === 'width') {
        const currentWidth = obj.width || 1
        obj.set('scaleX', (value as number) / currentWidth)
      } else if (key === 'height') {
        const currentHeight = obj.height || 1
        obj.set('scaleY', (value as number) / currentHeight)
      } else if (key === 'opacity') {
        obj.set('opacity', (value as number) / 100)
      } else if (key === 'fontSize') {
        // For font size, set the actual fontSize and reset scale to 1
        // This ensures the font size matches what the user enters
        obj.set('fontSize', value)
        obj.set('scaleX', 1)
        obj.set('scaleY', 1)
      } else if (key === 'left' || key === 'top') {
        // Constrain position within canvas bounds
        // Use logical canvas dimensions (template size), not screen pixels
        const templateWidth = (canvas as any)._templateWidth || 800
        const templateHeight = (canvas as any)._templateHeight || 600

        // Apply the new value
        obj.set(key as keyof typeof obj, value)
        obj.setCoords()

        // Get corner points in canvas coordinates
        const coords = obj.getCoords()
        const xs = coords.map((p: { x: number }) => p.x)
        const ys = coords.map((p: { y: number }) => p.y)
        const minX = Math.min(...xs)
        const maxX = Math.max(...xs)
        const minY = Math.min(...ys)
        const maxY = Math.max(...ys)

        // Calculate adjustment needed
        let dx = 0
        let dy = 0

        if (minX < 0) dx = -minX
        else if (maxX > templateWidth) dx = templateWidth - maxX

        if (minY < 0) dy = -minY
        else if (maxY > templateHeight) dy = templateHeight - maxY

        if (dx !== 0 || dy !== 0) {
          obj.set({
            left: (obj.left || 0) + dx,
            top: (obj.top || 0) + dy,
          })
        }
      } else {
        obj.set(key as keyof typeof obj, value)
      }

      obj.setCoords()
      canvas.renderAll()
      setHasUnsavedChanges(true)
      captureHistory('Property change')

      // Update local state
      setProperties((prev) => (prev ? { ...prev, [key]: value } : null))
    },
    [canvas, selectedObjectId, setHasUnsavedChanges, findObjectByName, captureHistory],
  )

  if (!properties) {
    // Show canvas settings when nothing is selected
    return (
      <div className="flex h-full flex-col">
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">{t('canvasSettings')}</h3>
          <p className="text-xs text-muted-foreground">{t('canvasSettingsDescription')}</p>
        </div>
        <ScrollArea className="flex-1">
          <div className="space-y-6 p-4">
            {/* Background Color section */}
            <div className="space-y-4">
              <h4 className="text-sm font-medium">{t('backgroundColor')}</h4>

              {/* Transparent checkbox */}
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="transparent"
                  checked={isTransparent}
                  onCheckedChange={(checked) => {
                    if (checked) {
                      updateBackgroundColor(null)
                    } else {
                      updateBackgroundColor(previousBackgroundColor)
                    }
                  }}
                />
                <Label htmlFor="transparent" className="text-sm font-normal cursor-pointer">
                  {t('transparent')}
                </Label>
              </div>

              {/* Color picker (disabled when transparent) */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={backgroundColor || '#ffffff'}
                    onChange={(e) => updateBackgroundColor(e.target.value)}
                    disabled={isTransparent}
                    className="h-8 w-8 cursor-pointer rounded border disabled:cursor-not-allowed disabled:opacity-50"
                  />
                  <Input
                    value={backgroundColor || ''}
                    onChange={(e) => updateBackgroundColor(e.target.value)}
                    disabled={isTransparent}
                    placeholder={isTransparent ? t('transparent') : '#ffffff'}
                    className="h-8 flex-1"
                  />
                </div>

                {/* Brand color swatches */}
                {allColors.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {allColors.map((color, i) => (
                      <button
                        key={i}
                        className="h-6 w-6 rounded border transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-50"
                        style={{ backgroundColor: color.hex }}
                        onClick={() => updateBackgroundColor(color.hex)}
                        disabled={isTransparent}
                        title={color.name}
                        aria-label={color.name}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </ScrollArea>
      </div>
    )
  }

  const isText = properties.text !== undefined
  const isGroup = properties.objectType === 'group' || properties.objectType === 'activeselection'
  const supportsFill = !isGroup && properties.objectType !== 'line'

  return (
    <div className="flex h-full flex-col">
      <div className="border-b px-4 py-3">
        <h3 className="font-semibold">{t('title')}</h3>
        <p className="text-xs text-muted-foreground">{t('description')}</p>
      </div>

      <ScrollArea className="flex-1">
        <div className="space-y-6 p-4">
          {/* Transform section */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">{t('transform')}</h4>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">X</Label>
                <Input
                  type="number"
                  value={properties.left}
                  onChange={(e) => updateProperty('left', parseInt(e.target.value) || 0)}
                  className="h-8"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Y</Label>
                <Input
                  type="number"
                  value={properties.top}
                  onChange={(e) => updateProperty('top', parseInt(e.target.value) || 0)}
                  className="h-8"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('width')}</Label>
                <Input
                  type="number"
                  value={properties.width}
                  onChange={(e) => updateProperty('width', parseInt(e.target.value) || 1)}
                  className="h-8"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t('height')}</Label>
                <Input
                  type="number"
                  value={properties.height}
                  onChange={(e) => updateProperty('height', parseInt(e.target.value) || 1)}
                  className="h-8"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">{t('rotation')}</Label>
              <div className="flex items-center gap-2">
                <Slider
                  value={[properties.angle]}
                  onValueChange={([v]: number[]) => updateProperty('angle', v)}
                  min={0}
                  max={360}
                  step={1}
                  className="flex-1"
                />
                <span className="w-12 text-right text-sm">{properties.angle}°</span>
              </div>
            </div>
          </div>

          <Separator />

          {/* Appearance section */}
          <div className="space-y-4">
            <h4 className="text-sm font-medium">{t('appearance')}</h4>

            <div className="space-y-1.5">
              <Label className="text-xs">{t('opacity')}</Label>
              <div className="flex items-center gap-2">
                <Slider
                  value={[properties.opacity]}
                  onValueChange={([v]: number[]) => updateProperty('opacity', v)}
                  min={0}
                  max={100}
                  step={1}
                  className="flex-1"
                />
                <span className="w-12 text-right text-sm">{properties.opacity}%</span>
              </div>
            </div>

            {!isText && !isGroup && (
              <>
                {supportsFill && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t('fill')}</Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={properties.fill}
                        onChange={(e) => updateProperty('fill', e.target.value)}
                        className="h-8 w-8 cursor-pointer rounded border"
                      />
                      <Input
                        value={properties.fill}
                        onChange={(e) => updateProperty('fill', e.target.value)}
                        className="h-8 flex-1"
                      />
                    </div>
                    {allColors.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {allColors.map((color, i) => (
                          <button
                            key={i}
                            className="h-6 w-6 rounded border transition-transform hover:scale-110"
                            style={{ backgroundColor: color.hex }}
                            onClick={() => updateProperty('fill', color.hex)}
                            title={color.name}
                            aria-label={color.name}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('stroke')}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={properties.stroke || '#000000'}
                      onChange={(e) => updateProperty('stroke', e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border"
                    />
                    <Input
                      value={properties.stroke}
                      onChange={(e) => updateProperty('stroke', e.target.value)}
                      className="h-8 flex-1"
                      placeholder={t('placeholders.noStroke')}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('strokeWidth')}</Label>
                  <Input
                    type="number"
                    value={properties.strokeWidth}
                    onChange={(e) => updateProperty('strokeWidth', parseInt(e.target.value) || 0)}
                    min={0}
                    className="h-8"
                  />
                </div>
              </>
            )}
          </div>

          {/* Text section */}
          {isText && (
            <>
              <Separator />

              <div className="space-y-4">
                <h4 className="text-sm font-medium">{t('text')}</h4>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('textColor')}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={properties.fill}
                      onChange={(e) => updateProperty('fill', e.target.value)}
                      className="h-8 w-8 cursor-pointer rounded border"
                    />
                    <Input
                      value={properties.fill}
                      onChange={(e) => updateProperty('fill', e.target.value)}
                      className="h-8 flex-1"
                    />
                  </div>
                  {allColors.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {allColors.map((color, i) => (
                        <button
                          key={i}
                          className="h-6 w-6 rounded border transition-transform hover:scale-110"
                          style={{ backgroundColor: color.hex }}
                          onClick={() => updateProperty('fill', color.hex)}
                          title={color.name}
                          aria-label={color.name}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('fontSize')}</Label>
                  <Input
                    type="number"
                    value={properties.fontSize || 16}
                    onChange={(e) => updateProperty('fontSize', parseInt(e.target.value) || 16)}
                    min={1}
                    className="h-8"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('fontFamily')}</Label>
                  <Select
                    value={properties.fontFamily || 'Arial'}
                    onValueChange={(v: string) => updateProperty('fontFamily', v)}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {BUILTIN_FONTS.map((font) => (
                        <SelectItem key={font} value={font}>
                          {font}
                        </SelectItem>
                      ))}
                      {fontFamilies.map((font) => (
                        <SelectItem key={font} value={font}>
                          {font}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('fontWeight')}</Label>
                  <Select
                    value={properties.fontWeight || 'normal'}
                    onValueChange={(v: string) => updateProperty('fontWeight', v)}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">{t('fontWeights.normal')}</SelectItem>
                      <SelectItem value="bold">{t('fontWeights.bold')}</SelectItem>
                      <SelectItem value="100">{t('fontWeights.thin')}</SelectItem>
                      <SelectItem value="300">{t('fontWeights.light')}</SelectItem>
                      <SelectItem value="500">{t('fontWeights.medium')}</SelectItem>
                      <SelectItem value="600">{t('fontWeights.semibold')}</SelectItem>
                      <SelectItem value="700">{t('fontWeights.bold700')}</SelectItem>
                      <SelectItem value="900">{t('fontWeights.black')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">{t('textAlign')}</Label>
                  <Select
                    value={properties.textAlign || 'left'}
                    onValueChange={(v: string) => updateProperty('textAlign', v)}
                  >
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="left">{t('textAligns.left')}</SelectItem>
                      <SelectItem value="center">{t('textAligns.center')}</SelectItem>
                      <SelectItem value="right">{t('textAligns.right')}</SelectItem>
                      <SelectItem value="justify">{t('textAligns.justify')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
