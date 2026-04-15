'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Canvas, FabricObject, Textbox, FabricImage } from 'fabric'
import {
  IconArrowLeft,
  IconDeviceFloppy,
  IconDownload,
  IconPhoto,
  IconTypography,
  IconPalette,
  IconLock,
  IconLockOpen,
  IconMinus,
  IconPlus,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'
import { ExportDialog } from '@/components/template-builder/ExportDialog'

// Extend FabricObject type to include name
declare module 'fabric' {
  interface FabricObject {
    name?: string
  }
}

interface TemplateEditorProps {
  template: Template
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
  userId: string
}

interface EditableElement {
  elementId: string
  elementType: string
  label?: string | null
  permissions: {
    canEditContent?: boolean | null
    canMove?: boolean | null
    canResize?: boolean | null
    canRotate?: boolean | null
    canChangeColor?: boolean | null
    canChangeFont?: boolean | null
  }
  constraints: {
    allowedColors?: ColorPalette[] | string[] | null
    allowedFonts?: TypographySpec[] | string[] | null
    maxCharacters?: number | null
    minFontSize?: number | null
    maxFontSize?: number | null
    aspectRatioLocked?: boolean | null
  }
}

export function TemplateEditor({
  template,
  colorPalettes,
  typographySpecs,
  userId,
}: TemplateEditorProps) {
  const router = useRouter()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const fabricRef = useRef<Canvas | null>(null)
  const [selectedObject, setSelectedObject] = useState<FabricObject | null>(null)
  const [saving, setSaving] = useState(false)
  const [creationName, setCreationName] = useState(`${template.name} - Copy`)
  const [textContent, setTextContent] = useState('')
  const [selectedFont, setSelectedFont] = useState('')
  const [zoom, setZoom] = useState(100)
  const [backgroundColor, setBackgroundColor] = useState<string | null>('#ffffff')

  // Build editable elements map
  const editableMap = new Map<string, EditableElement>()
  template.editableElements?.forEach((el) => {
    editableMap.set(el.elementId, el as EditableElement)
  })

  // Locked elements set
  const lockedSet = new Set(template.lockedElements?.map((el) => el.elementId) || [])

  // Load fonts from typography specs
  useEffect(() => {
    const loadFonts = async () => {
      const fontPromises: Promise<void>[] = []
      
      typographySpecs.forEach((spec) => {
        if (spec.googleFontUrl) {
          // Load Google Font stylesheet
          const linkId = `font-${spec.id}`
          if (!document.getElementById(linkId)) {
            const link = document.createElement('link')
            link.id = linkId
            link.rel = 'stylesheet'
            link.href = spec.googleFontUrl
            document.head.appendChild(link)
          }
          
          // Wait for the font to be ready
          fontPromises.push(
            document.fonts.load(`16px "${spec.fontFamily}"`).then(() => {})
          )
        }
      })
      
      // Wait for all fonts to load, then re-render canvas if it exists
      await Promise.allSettled(fontPromises)
      if (fabricRef.current) {
        // Re-initialize text dimensions for all text objects
        fabricRef.current.getObjects().forEach((obj) => {
          if (obj instanceof Textbox) {
            obj.initDimensions()
          }
        })
        fabricRef.current.renderAll()
      }
    }
    
    loadFonts()
  }, [typographySpecs])

  // Initialize Fabric.js canvas
  useEffect(() => {
    if (!canvasRef.current) return

    const canvas = new Canvas(canvasRef.current, {
      width: template.format?.width || 800,
      height: template.format?.height || 600,
      backgroundColor: '', // Will be set after loading canvasData
      selection: true,
      preserveObjectStacking: true,
    })

    fabricRef.current = canvas

    // Load canvas data from template
    if (template.canvasData) {
      canvas.loadFromJSON(template.canvasData as object).then(() => {
        // Sync background color state from loaded canvas
        const loadedBg = canvas.backgroundColor
        setBackgroundColor(
          typeof loadedBg === 'string' && loadedBg !== '' ? loadedBg : null
        )
        
        // Apply edit constraints to each object
        canvas.getObjects().forEach((obj) => {
          const objName = obj.name || ''
          
          if (lockedSet.has(objName)) {
            // Fully lock this object
            obj.set({
              selectable: false,
              evented: false,
              hasControls: false,
              hasBorders: false,
              lockMovementX: true,
              lockMovementY: true,
              lockRotation: true,
              lockScalingX: true,
              lockScalingY: true,
            })
          } else if (editableMap.has(objName)) {
            const config = editableMap.get(objName)!
            applyConstraints(obj, config)
          } else {
            // Default: lock everything not explicitly editable
            obj.set({
              selectable: false,
              evented: false,
            })
          }
        })
        canvas.renderAll()
      })
    } else {
      // No canvas data, set default white background
      canvas.backgroundColor = '#ffffff'
      setBackgroundColor('#ffffff')
    }

    // Selection events
    canvas.on('selection:created', (e) => {
      const obj = e.selected?.[0] || null
      setSelectedObject(obj)
      if (obj instanceof Textbox) {
        setTextContent(obj.text || '')
        setSelectedFont(obj.fontFamily || '')
      }
    })

    canvas.on('selection:updated', (e) => {
      const obj = e.selected?.[0] || null
      setSelectedObject(obj)
      if (obj instanceof Textbox) {
        setTextContent(obj.text || '')
        setSelectedFont(obj.fontFamily || '')
      }
    })

    canvas.on('selection:cleared', () => {
      setSelectedObject(null)
      setTextContent('')
      setSelectedFont('')
    })

    // Listen for text changes from direct canvas editing
    canvas.on('text:changed', (e) => {
      const target = e.target
      if (target instanceof Textbox) {
        setTextContent(target.text || '')
      }
    })

    return () => {
      canvas.dispose()
    }
  }, [template])

  // Fit canvas to container and handle zoom
  useEffect(() => {
    if (!fabricRef.current || !containerRef.current) return

    const canvas = fabricRef.current
    const container = containerRef.current
    const canvasWidth = template.format?.width || 800
    const canvasHeight = template.format?.height || 600

    const updateScale = () => {
      const containerWidth = container.clientWidth - 64 // Padding
      const containerHeight = container.clientHeight - 64

      const scaleX = containerWidth / canvasWidth
      const scaleY = containerHeight / canvasHeight
      const baseScale = Math.min(scaleX, scaleY, 1)
      const finalScale = baseScale * (zoom / 100)

      // Use Fabric's native zoom which properly handles coordinates
      canvas.setZoom(finalScale)
      
      // Update canvas dimensions to match the scaled size
      canvas.setDimensions({
        width: canvasWidth * finalScale,
        height: canvasHeight * finalScale,
      })
      
      canvas.renderAll()
    }

    updateScale()

    const resizeObserver = new ResizeObserver(updateScale)
    resizeObserver.observe(container)

    return () => resizeObserver.disconnect()
  }, [fabricRef.current, zoom, template.format])

  // Zoom with scroll
  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -10 : 10
        setZoom((prev) => Math.min(400, Math.max(10, prev + delta)))
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleWheel)
  }, [])

  // Apply edit constraints to an object
  const applyConstraints = (obj: FabricObject, config: EditableElement) => {
    const { permissions } = config

    obj.set({
      selectable: true,
      evented: true,
      lockMovementX: !permissions.canMove,
      lockMovementY: !permissions.canMove,
      lockRotation: !permissions.canRotate,
      lockScalingX: !permissions.canResize,
      lockScalingY: !permissions.canResize,
      hasControls: permissions.canResize || permissions.canRotate,
    })

    // For images with aspect ratio lock
    if (config.constraints.aspectRatioLocked && obj.type === 'image') {
      obj.setControlsVisibility({
        mt: false,
        mb: false,
        ml: false,
        mr: false,
      })
    }
  }

  // Get editable info for selected object
  const getEditableInfo = useCallback(() => {
    if (!selectedObject) return null
    const objName = selectedObject.name || ''
    return editableMap.get(objName) || null
  }, [selectedObject])

  // Handle text change
  const handleTextChange = (value: string) => {
    if (!selectedObject || !(selectedObject instanceof Textbox)) return
    
    const config = getEditableInfo()
    if (config?.constraints.maxCharacters && value.length > config.constraints.maxCharacters) {
      return // Don't allow exceeding max characters
    }

    setTextContent(value)
    selectedObject.set('text', value)
    fabricRef.current?.renderAll()
  }

  // Handle font change
  const handleFontChange = async (fontFamily: string) => {
    if (!selectedObject || !(selectedObject instanceof Textbox)) return
    if (!fontFamily) return // Don't process empty selection

    setSelectedFont(fontFamily)
    
    // Wait for font to be loaded before applying
    try {
      await document.fonts.load(`16px "${fontFamily}"`)
    } catch {
      // Font might not be available, continue anyway
    }
    
    selectedObject.set('fontFamily', fontFamily)
    // Force Fabric to recalculate text dimensions
    selectedObject.initDimensions()
    fabricRef.current?.renderAll()
  }

  // Handle color change
  const handleColorChange = (color: string) => {
    if (!selectedObject) return
    
    const config = getEditableInfo()
    if (!config?.permissions.canChangeColor) return

    if (selectedObject instanceof Textbox) {
      selectedObject.set('fill', color)
    } else {
      selectedObject.set('fill', color)
    }
    fabricRef.current?.renderAll()
  }

  // Handle image replacement
  const handleImageReplace = async (file: File) => {
    if (!selectedObject || selectedObject.type !== 'image') return

    const config = getEditableInfo()
    if (!config?.permissions.canEditContent) return

    const reader = new FileReader()
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string
      const img = await FabricImage.fromURL(dataUrl)
      
      // Preserve position and size
      img.set({
        left: selectedObject.left,
        top: selectedObject.top,
        scaleX: selectedObject.scaleX,
        scaleY: selectedObject.scaleY,
        angle: selectedObject.angle,
        name: selectedObject.name,
      })

      // Apply same constraints
      if (config) {
        applyConstraints(img, config)
      }

      const canvas = fabricRef.current
      if (canvas) {
        canvas.remove(selectedObject)
        canvas.add(img)
        canvas.setActiveObject(img)
        canvas.renderAll()
      }
    }
    reader.readAsDataURL(file)
  }

  // Save creation
  const handleSave = async () => {
    if (!fabricRef.current) return
    setSaving(true)

    try {
      // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
      const canvasData = fabricRef.current.toObject(['name'])
      
      const response = await fetch('/api/user-creations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: creationName,
          template: template.id,
          canvasData,
          status: 'draft',
        }),
      })

      if (response.ok) {
        const data = await response.json()
        router.push(`/my-creations/${data.doc.id}/edit`)
      }
    } catch (error) {
      console.error('Failed to save:', error)
    } finally {
      setSaving(false)
    }
  }

  const [exportOpen, setExportOpen] = useState(false)

  const editableInfo = getEditableInfo()
  const isTextSelected = selectedObject instanceof Textbox
  const isImageSelected = selectedObject?.type === 'image'

  // Get allowed colors for selected object
  const getAllowedColors = () => {
    if (!editableInfo?.constraints.allowedColors) return colorPalettes
    
    const allowedIds = editableInfo.constraints.allowedColors
    if (typeof allowedIds[0] === 'string') {
      return colorPalettes.filter((p) => (allowedIds as string[]).includes(String(p.id)))
    }
    return allowedIds as ColorPalette[]
  }

  return (
    <div className="flex h-screen flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-4 py-2">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()}>
            <IconArrowLeft className="h-5 w-5" />
          </Button>
          <Input
            value={creationName}
            onChange={(e) => setCreationName(e.target.value)}
            className="w-64"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setExportOpen(true)}>
            <IconDownload className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <IconDeviceFloppy className="mr-2 h-4 w-4" />
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Canvas area */}
        <div
          ref={containerRef}
          className="flex h-full w-full flex-1 items-center justify-center overflow-auto bg-muted/50 p-8"
        >
          <div
            className="shadow-lg"
            style={
              backgroundColor === null
                ? {
                    backgroundImage:
                      'repeating-conic-gradient(#d4d4d4 0% 25%, #ffffff 0% 50%)',
                    backgroundSize: '16px 16px',
                  }
                : undefined
            }
          >
            <canvas ref={canvasRef} />
          </div>
        </div>

        {/* Sidebar */}
        <aside className="w-80 border-l bg-background p-4 overflow-y-auto overflow-x-visible">
          {selectedObject ? (
            <div className="space-y-6">
              <div>
                <h3 className="mb-2 font-semibold">
                  {editableInfo?.label || selectedObject.name || 'Selected Element'}
                </h3>
                {editableInfo ? (
                  <div className="flex items-center gap-1 text-xs text-green-600">
                    <IconLockOpen className="h-3 w-3" />
                    Editable
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <IconLock className="h-3 w-3" />
                    Locked
                  </div>
                )}
              </div>

              {/* Text editing */}
              {isTextSelected && editableInfo?.permissions.canEditContent && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">Text Content</label>
                  <textarea
                    value={textContent}
                    onChange={(e) => handleTextChange(e.target.value)}
                    className="w-full rounded-md border p-2 text-sm"
                    rows={3}
                  />
                  {editableInfo.constraints.maxCharacters && (
                    <p className="text-xs text-muted-foreground">
                      {textContent.length} / {editableInfo.constraints.maxCharacters}
                    </p>
                  )}
                </div>
              )}

              {/* Color picker */}
              {editableInfo?.permissions.canChangeColor && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <IconPalette className="h-4 w-4" />
                    Color
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {getAllowedColors().flatMap((palette) =>
                      palette.colors?.map((color, i) => (
                        <button
                          key={`${palette.id}-${i}`}
                          className="h-8 w-8 rounded-md border shadow-sm transition-transform hover:scale-110"
                          style={{ backgroundColor: color.hex }}
                          onClick={() => handleColorChange(color.hex)}
                          title={color.name}
                        />
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* Image replacement */}
              {isImageSelected && editableInfo?.permissions.canEditContent && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <IconPhoto className="h-4 w-4" />
                    Replace Image
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) handleImageReplace(file)
                    }}
                    className="text-sm"
                  />
                </div>
              )}

              {/* Font selection */}
              {isTextSelected && editableInfo?.permissions.canChangeFont && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <IconTypography className="h-4 w-4" />
                    Font
                  </label>
                  <select
                    className="w-full cursor-pointer rounded-md border bg-background p-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    value={selectedFont}
                    onChange={(e) => {
                      const value = e.target.value
                      if (value) {
                        handleFontChange(value)
                      }
                    }}
                  >
                    <option value="">Select a font...</option>
                    {typographySpecs.map((spec) => (
                      <option key={spec.id} value={spec.fontFamily || ''}>
                        {spec.name} {spec.fontFamily ? `(${spec.fontFamily})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center text-muted-foreground">
              <p className="text-sm">Select an element to edit</p>
              <p className="mt-2 text-xs">
                Only highlighted elements can be customized.
              </p>
            </div>
          )}

          {/* Template info */}
          <div className="mt-8 border-t pt-4">
            <h4 className="mb-2 text-sm font-medium">Template Info</h4>
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Size</dt>
                <dd>{template.format?.width} × {template.format?.height} px</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Category</dt>
                <dd>{template.category}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Editable elements</dt>
                <dd>{template.editableElements?.length || 0}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Status bar with zoom controls */}
      <div className="flex h-10 items-center justify-between border-t bg-muted/30 px-4 text-sm">
        {/* Left side - Canvas info */}
        <div className="flex items-center gap-4 text-muted-foreground">
          <span>
            {template.format?.width || 800} × {template.format?.height || 600} px
          </span>
        </div>

        {/* Right side - Zoom controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setZoom((z) => Math.max(10, z - 10))}
            disabled={zoom <= 10}
          >
            <IconMinus className="h-3.5 w-3.5" />
          </Button>

          <div className="flex w-32 items-center gap-2">
            <Slider
              value={[zoom]}
              onValueChange={([v]) => setZoom(v)}
              min={10}
              max={400}
              step={10}
              className="flex-1"
            />
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setZoom((z) => Math.min(400, z + 10))}
            disabled={zoom >= 400}
          >
            <IconPlus className="h-3.5 w-3.5" />
          </Button>

          <span className="w-12 text-right tabular-nums">{zoom}%</span>
        </div>
      </div>

      <ExportDialog
        open={exportOpen}
        onOpenChange={setExportOpen}
        canvas={fabricRef.current}
        fileName={creationName}
        templateDpi={template.format?.dpi}
        canvasWidth={template.format?.width || 800}
        canvasHeight={template.format?.height || 600}
      />
    </div>
  )
}
