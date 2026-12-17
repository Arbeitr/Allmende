'use client'

import { useTranslations } from 'next-intl'
import {
  IconTypography,
  IconRectangle,
  IconCircle,
  IconLine,
  IconPhoto,
  IconBrandTrello,
  IconPointer,
  IconAlignLeft,
  IconAlignCenter,
  IconAlignRight,
  IconAlignBoxLeftTop,
  IconAlignBoxTopCenter,
  IconAlignBoxBottomCenter,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconBrush,
  IconSettings,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Separator } from '@/components/ui/separator'
import { useBuilder } from './BuilderContext'
import {
  Rect,
  Circle,
  Line,
  IText,
  FabricImage,
  loadSVGFromURL,
  Group,
  type FabricObject,
} from 'fabric'
import type { LogoSet, ColorPalette, TypographySpec } from '@/payload-types'

interface BuilderToolbarProps {
  logoSets: LogoSet[]
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
}

export function BuilderToolbar({ logoSets, colorPalettes, typographySpecs }: BuilderToolbarProps) {
  const t = useTranslations('templateBuilder.builder.toolbar')
  const {
    canvas,
    addObject,
    selectedObjectId,
    undo,
    redo,
    canUndo,
    canRedo,
    builderMode,
    setBuilderMode,
    setShowConstraints,
  } = useBuilder()

  // Generate unique ID
  const generateId = () => `element-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`

  const getTemplateSize = () => ({
    width: ((canvas as any)?._templateWidth as number) || 800,
    height: ((canvas as any)?._templateHeight as number) || 600,
  })

  // Default sizes scale with the template's shorter side so elements are usable on any format
  const baseSize = () => {
    const { width, height } = getTemplateSize()
    return Math.min(width, height)
  }

  // Center in the template, cascading so consecutive additions don't stack exactly
  const placeInCenter = (obj: FabricObject) => {
    if (!canvas) return
    const { width, height } = getTemplateSize()
    const offset = (canvas.getObjects().length % 5) * Math.round(baseSize() * 0.03)
    obj.set({
      left: (width - obj.getScaledWidth()) / 2 + offset,
      top: (height - obj.getScaledHeight()) / 2 + offset,
    })
    obj.setCoords()
  }

  const fitWithin = (obj: FabricObject, maxSize: number) => {
    const w = obj.width || 0
    const h = obj.height || 0
    if (w > maxSize || h > maxSize) obj.scale(maxSize / Math.max(w, h))
  }

  // Get primary color from palette
  const getPrimaryColor = () => {
    if (colorPalettes.length > 0) {
      const palette = colorPalettes[0]
      if (palette.colors && palette.colors.length > 0) {
        return palette.colors[0].hex || '#3b82f6'
      }
    }
    return '#3b82f6'
  }

  // Get font family from typography
  const getFontFamily = () => {
    if (typographySpecs.length > 0) {
      const spec = typographySpecs[0]
      return spec.fontFamily || 'Arial'
    }
    return 'Arial'
  }

  const handleAddText = () => {
    if (!canvas) return

    const id = generateId()
    const text = new IText('Double-click to edit', {
      fontSize: Math.max(12, Math.round(baseSize() * 0.05)),
      fontFamily: getFontFamily(),
      fill: '#000000',
      name: id,
    } as any)
    placeInCenter(text)

    canvas.add(text)
    canvas.setActiveObject(text)
    canvas.renderAll()

    addObject({
      id,
      type: 'i-text',
      name: 'Text Element',
    })
  }

  const handleAddRectangle = () => {
    if (!canvas) return

    const id = generateId()
    const rect = new Rect({
      width: Math.round(baseSize() * 0.4),
      height: Math.round(baseSize() * 0.3),
      fill: getPrimaryColor(),
      stroke: '#000000',
      strokeWidth: 0,
      name: id,
    } as any)
    placeInCenter(rect)

    canvas.add(rect)
    canvas.setActiveObject(rect)
    canvas.renderAll()

    addObject({
      id,
      type: 'rect',
      name: 'Rectangle',
    })
  }

  const handleAddCircle = () => {
    if (!canvas) return

    const id = generateId()
    const circle = new Circle({
      radius: Math.round(baseSize() * 0.15),
      fill: getPrimaryColor(),
      stroke: '#000000',
      strokeWidth: 0,
      name: id,
    } as any)
    placeInCenter(circle)

    canvas.add(circle)
    canvas.setActiveObject(circle)
    canvas.renderAll()

    addObject({
      id,
      type: 'circle',
      name: 'Circle',
    })
  }

  const handleAddLine = () => {
    if (!canvas) return

    const id = generateId()
    const length = Math.round(baseSize() * 0.4)
    const line = new Line([0, 0, length, 0], {
      stroke: '#000000',
      strokeWidth: Math.max(2, Math.round(baseSize() * 0.004)),
      name: id,
    } as any)
    placeInCenter(line)

    canvas.add(line)
    canvas.setActiveObject(line)
    canvas.renderAll()

    addObject({
      id,
      type: 'line',
      name: 'Line',
    })
  }

  const handleAddImage = async () => {
    if (!canvas) return

    // Create file input
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return

      const reader = new FileReader()
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string
        const id = generateId()

        try {
          const img = await FabricImage.fromURL(dataUrl)
          ;(img as any).name = id

          fitWithin(img, Math.round(baseSize() * 0.5))
          placeInCenter(img)

          canvas.add(img)
          canvas.setActiveObject(img)
          canvas.renderAll()

          addObject({
            id,
            type: 'image',
            name: file.name.replace(/\.[^.]+$/, ''),
          })
        } catch (err) {
          console.error('Failed to load image:', err)
        }
      }
      reader.readAsDataURL(file)
    }
    input.click()
  }

  const handleAddLogo = async (logoSet: LogoSet) => {
    if (!canvas) return

    // Get the SVG or PNG file from logo set
    const svgFile = logoSet.files?.svg
    const pngFile = logoSet.files?.png

    const id = generateId()

    try {
      // Prefer SVG for better quality and proper bounding box
      if (svgFile && typeof svgFile !== 'number') {
        const svgUrl = (svgFile as any).url
        if (svgUrl) {
          // Use loadSVGFromURL for proper SVG parsing with correct bounding boxes
          const { objects } = await loadSVGFromURL(svgUrl, undefined, { crossOrigin: 'anonymous' })

          // Filter out null objects
          const validObjects = objects.filter((obj): obj is NonNullable<typeof obj> => obj !== null)

          if (validObjects.length > 0) {
            // Create a group from SVG objects or use single object
            let logoObject: any
            if (validObjects.length === 1) {
              logoObject = validObjects[0]
            } else {
              logoObject = new Group(validObjects)
            }

            logoObject.name = id

            fitWithin(logoObject, Math.round(baseSize() * 0.25))
            placeInCenter(logoObject)

            canvas.add(logoObject)
            canvas.setActiveObject(logoObject)
            canvas.renderAll()

            addObject({
              id,
              type: 'image',
              name: `Logo: ${logoSet.name}`,
            })
            return
          }
        }
      }

      // Fallback to PNG if SVG not available or failed
      const logoFile = pngFile || svgFile
      if (!logoFile || typeof logoFile === 'number') return

      const logoUrl = (logoFile as any).url
      if (!logoUrl) return

      const img = await FabricImage.fromURL(logoUrl, { crossOrigin: 'anonymous' })
      ;(img as any).name = id

      fitWithin(img, Math.round(baseSize() * 0.25))
      placeInCenter(img)

      canvas.add(img)
      canvas.setActiveObject(img)
      canvas.renderAll()

      addObject({
        id,
        type: 'image',
        name: `Logo: ${logoSet.name}`,
      })
    } catch (err) {
      console.error('Failed to load logo:', err)
    }
  }

  const handleAddLogoFiles = async (files: { svg?: unknown; png?: unknown }, label: string) => {
    if (!canvas) return

    const svgFile = files.svg
    const pngFile = files.png
    const id = generateId()

    try {
      if (svgFile && typeof svgFile !== 'number') {
        const svgUrl = (svgFile as any).url
        if (svgUrl) {
          const { objects } = await loadSVGFromURL(svgUrl, undefined, { crossOrigin: 'anonymous' })
          const validObjects = objects.filter((obj): obj is NonNullable<typeof obj> => obj !== null)
          if (validObjects.length > 0) {
            let logoObject: any
            if (validObjects.length === 1) {
              logoObject = validObjects[0]
            } else {
              logoObject = new Group(validObjects)
            }
            logoObject.name = id
            fitWithin(logoObject, Math.round(baseSize() * 0.25))
            placeInCenter(logoObject)
            canvas.add(logoObject)
            canvas.setActiveObject(logoObject)
            canvas.renderAll()
            addObject({ id, type: 'image', name: `Logo: ${label}` })
            return
          }
        }
      }

      const logoFile = pngFile || svgFile
      if (!logoFile || typeof logoFile === 'number') return
      const logoUrl = (logoFile as any).url
      if (!logoUrl) return

      const img = await FabricImage.fromURL(logoUrl, { crossOrigin: 'anonymous' })
      ;(img as any).name = id
      fitWithin(img, Math.round(baseSize() * 0.25))
      placeInCenter(img)
      canvas.add(img)
      canvas.setActiveObject(img)
      canvas.renderAll()
      addObject({ id, type: 'image', name: `Logo: ${label}` })
    } catch (err) {
      console.error('Failed to load logo:', err)
    }
  }

  // Alignment functions
  const alignSelected = (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!canvas) return

    const activeObject = canvas.getActiveObject()
    if (!activeObject) return

    const canvasWidth = (canvas as any)._templateWidth || 800
    const canvasHeight = (canvas as any)._templateHeight || 600

    switch (alignment) {
      case 'left':
        activeObject.set('left', 0)
        break
      case 'center':
        activeObject.set(
          'left',
          (canvasWidth - (activeObject.width || 0) * (activeObject.scaleX || 1)) / 2,
        )
        break
      case 'right':
        activeObject.set(
          'left',
          canvasWidth - (activeObject.width || 0) * (activeObject.scaleX || 1),
        )
        break
      case 'top':
        activeObject.set('top', 0)
        break
      case 'middle':
        activeObject.set(
          'top',
          (canvasHeight - (activeObject.height || 0) * (activeObject.scaleY || 1)) / 2,
        )
        break
      case 'bottom':
        activeObject.set(
          'top',
          canvasHeight - (activeObject.height || 0) * (activeObject.scaleY || 1),
        )
        break
    }

    activeObject.setCoords()
    canvas.renderAll()
    // Routes through the standard modification path (history + unsaved flag)
    canvas.fire('object:modified', { target: activeObject })
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex items-center gap-1 rounded-lg border bg-background p-1.5 shadow-sm">
        {/* Undo/Redo */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={undo}
                disabled={!canUndo}
                aria-label={t('undo')}
                aria-keyshortcuts="Control+Z"
              >
                <IconArrowBackUp className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t('undo')}</p>
              <p className="text-xs text-muted-foreground">Ctrl+Z</p>
            </TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={redo}
                disabled={!canRedo}
                aria-label={t('redo')}
                aria-keyshortcuts="Control+Shift+Z Control+Y"
              >
                <IconArrowForwardUp className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              <p>{t('redo')}</p>
              <p className="text-xs text-muted-foreground">Ctrl+Shift+Z or Ctrl+Y</p>
            </TooltipContent>
          </Tooltip>
        </div>

        <Separator orientation="vertical" className="mx-1 h-6" />

        {/* Element tools */}
        <div className="flex items-center gap-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleAddText}
                aria-label={t('addText')}
              >
                <IconTypography className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('addText')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleAddRectangle}
                aria-label={t('addRectangle')}
              >
                <IconRectangle className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('addRectangle')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleAddCircle}
                aria-label={t('addCircle')}
              >
                <IconCircle className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('addCircle')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleAddLine}
                aria-label={t('addLine')}
              >
                <IconLine className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('addLine')}</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={handleAddImage}
                aria-label={t('addImage')}
              >
                <IconPhoto className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('addImage')}</TooltipContent>
          </Tooltip>
        </div>

        {/* Logo dropdown */}
        {logoSets.length > 0 && (
          <>
            <Separator orientation="vertical" className="mx-1 h-6" />
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger asChild>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      aria-label={t('addLogo')}
                    >
                      <IconBrandTrello className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                </TooltipTrigger>
                <TooltipContent>{t('addLogo')}</TooltipContent>
              </Tooltip>
              <DropdownMenuContent align="start">
                {logoSets.map((logoSet) => (
                  <div key={logoSet.id}>
                    <DropdownMenuItem onClick={() => handleAddLogo(logoSet)}>
                      {logoSet.name}
                    </DropdownMenuItem>
                    {logoSet.subdivisionVariants?.map((variant) => (
                      <DropdownMenuItem
                        key={variant.id}
                        className="pl-6 text-muted-foreground"
                        onClick={() =>
                          handleAddLogoFiles(
                            variant.files ?? {},
                            `${logoSet.name} – ${variant.name}`,
                          )
                        }
                      >
                        {logoSet.name} – {variant.name}
                      </DropdownMenuItem>
                    ))}
                  </div>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}

        {/* Alignment tools */}
        {selectedObjectId && (
          <>
            <Separator orientation="vertical" className="mx-1 h-6" />
            <div className="flex items-center gap-0.5">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('left')}
                    aria-label={t('alignLeft')}
                  >
                    <IconAlignLeft className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignLeft')}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('center')}
                    aria-label={t('alignCenter')}
                  >
                    <IconAlignCenter className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignCenter')}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('right')}
                    aria-label={t('alignRight')}
                  >
                    <IconAlignRight className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignRight')}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('top')}
                    aria-label={t('alignTop')}
                  >
                    <IconAlignBoxLeftTop className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignTop')}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('middle')}
                    aria-label={t('alignMiddle')}
                  >
                    <IconAlignBoxTopCenter className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignMiddle')}</TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => alignSelected('bottom')}
                    aria-label={t('alignBottom')}
                  >
                    <IconAlignBoxBottomCenter className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t('alignBottom')}</TooltipContent>
              </Tooltip>
            </div>
          </>
        )}

        <Separator orientation="vertical" className="mx-1 h-6" />

        {/* Design / Configure Mode Toggle */}
        <div className="flex items-center rounded-md border bg-muted/50 p-0.5">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={builderMode === 'design' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 gap-1.5 px-2.5 text-xs"
                onClick={() => {
                  setBuilderMode('design')
                  setShowConstraints(false)
                }}
              >
                <IconBrush className="h-3.5 w-3.5" />
                {t('designMode')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('designModeTooltip')}</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={builderMode === 'configure' ? 'default' : 'ghost'}
                size="sm"
                className="h-7 gap-1.5 px-2.5 text-xs"
                onClick={() => {
                  setBuilderMode('configure')
                  setShowConstraints(true)
                }}
              >
                <IconSettings className="h-3.5 w-3.5" />
                {t('configureMode')}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{t('configureModeTooltip')}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </TooltipProvider>
  )
}
