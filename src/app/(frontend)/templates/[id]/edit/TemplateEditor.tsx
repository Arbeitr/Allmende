'use client'

import { useEffect, useRef, useState, useMemo, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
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
  IconArrowBackUp,
  IconArrowForwardUp,
  IconCheck,
  IconLoader2,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Slider } from '@/components/ui/slider'
import { toast } from 'sonner'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'
import { ExportDialog } from '@/components/template-builder/ExportDialog'
import { SnapManager } from '@/lib/canvas/snapping'
import type { SVGLineData } from '@/lib/canvas/snapping'
import { CanvasHistoryManager } from '@/lib/canvas-history'
import { CATEGORY_KEYS } from '../../template-labels'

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

// Recursively find an object by name, searching inside groups (#6 helper)
function findObjectByName(canvas: Canvas, name: string): FabricObject | undefined {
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
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const t = useTranslations('templates.editor')
  const tTemplates = useTranslations('templates')
  const [creationName, setCreationName] = useState(() => t('copyName', { name: template.name }))
  const [textContent, setTextContent] = useState('')
  const [selectedFont, setSelectedFont] = useState('')
  const [zoom, setZoom] = useState(100)
  // zoom is relative to fit-to-window; displayZoom is the actual rendered scale
  const [displayZoom, setDisplayZoom] = useState(100)
  const tStatus = useTranslations('templateBuilder.builder.statusBar')
  const [backgroundColor, setBackgroundColor] = useState<string | null>('#ffffff')
  const [subElementHighlight, setSubElementHighlight] = useState<{
    cx: number
    cy: number
    width: number
    height: number
    angle: number
  } | null>(null)

  // Undo/Redo — canvas-only snapshots; history starts once the template has loaded
  const historyRef = useRef<CanvasHistoryManager | null>(null)
  if (!historyRef.current) historyRef.current = new CanvasHistoryManager()
  const isRestoringRef = useRef(false)
  // loadFromJSON drops non-serialized lock flags, so constraints must be re-applied after restore
  const applyConstraintsRef = useRef<((objects: FabricObject[]) => void) | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)

  // Snapping state
  const snapManagerRef = useRef<SnapManager | null>(null)
  const [guideLines, setGuideLines] = useState<SVGLineData[]>([])

  useEffect(() => {
    const history = historyRef.current!
    history.setOnChange(() => {
      setCanUndo(history.canUndo())
      setCanRedo(history.canRedo())
    })
    return () => history.dispose()
  }, [])

  const captureHistory = useCallback((immediate = true) => {
    const history = historyRef.current
    if (isRestoringRef.current || !fabricRef.current || !history) return
    history.capture(fabricRef.current.toObject(['name']), {}, undefined, immediate)
    setCanUndo(history.canUndo())
    setCanRedo(history.canRedo())
    setHasUnsavedChanges(true)
  }, [])

  const restore = useCallback(async (direction: 'undo' | 'redo') => {
    const canvas = fabricRef.current
    const history = historyRef.current
    if (!canvas || !history || isRestoringRef.current) return
    const state = direction === 'undo' ? history.undo() : history.redo()
    if (!state) return
    isRestoringRef.current = true
    try {
      await canvas.loadFromJSON(state.canvasData)
      applyConstraintsRef.current?.(canvas.getObjects())
      canvas.discardActiveObject()
      setSelectedObject(null)
      snapManagerRef.current?.rebuildIndex()
      canvas.renderAll()
      setHasUnsavedChanges(true)
    } catch (err) {
      console.error(`${direction} failed:`, err)
      if (direction === 'undo') history.redo()
      else history.undo()
    } finally {
      isRestoringRef.current = false
      setCanUndo(history.canUndo())
      setCanRedo(history.canRedo())
    }
  }, [])

  const undo = useCallback(() => restore('undo'), [restore])
  const redo = useCallback(() => restore('redo'), [restore])

  // Memoize editable elements map (#4)
  const editableMap = useMemo(() => {
    const map = new Map<string, EditableElement>()
    template.editableElements?.forEach((el) => {
      map.set(el.elementId, el as EditableElement)
    })
    return map
  }, [template.editableElements])

  // Memoize locked elements set (#4)
  const lockedSet = useMemo(
    () => new Set(template.lockedElements?.map((el) => el.elementId) || []),
    [template.lockedElements],
  )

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
          fontPromises.push(document.fonts.load(`16px "${spec.fontFamily}"`).then(() => {}))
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

    // StrictMode disposal guard (#1)
    let disposed = false

    const canvas = new Canvas(canvasRef.current, {
      width: template.format?.width || 800,
      height: template.format?.height || 600,
      backgroundColor: '', // Will be set after loading canvasData
      selection: true,
      preserveObjectStacking: true,
    })

    fabricRef.current = canvas

    // Recursively apply constraints to all objects including group children (#2)
    const applyConstraintsRecursively = (objects: FabricObject[]) => {
      for (const obj of objects) {
        const objName = (obj as any).name || ''

        if (lockedSet.has(objName)) {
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
          applyConstraints(obj, editableMap.get(objName)!)
        } else {
          obj.set({
            selectable: false,
            evented: false,
          })
        }

        // Recurse into groups — enable subTargetCheck so children are clickable
        if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
          ;(obj as any).subTargetCheck = true
          applyConstraintsRecursively((obj as any)._objects)
        }
      }
    }
    applyConstraintsRef.current = applyConstraintsRecursively

    // Load canvas data from template
    if (template.canvasData) {
      canvas
        .loadFromJSON(template.canvasData as object)
        .then(() => {
          if (disposed) return // StrictMode guard (#1)

          // Sync background color state from loaded canvas
          const loadedBg = canvas.backgroundColor
          setBackgroundColor(typeof loadedBg === 'string' && loadedBg !== '' ? loadedBg : null)

          applyConstraintsRecursively(canvas.getObjects())
          canvas.renderAll()
          historyRef.current?.init(canvas.toObject(['name']), {})

          // Initialize SnapManager after canvas is loaded
          const manager = new SnapManager(canvas, {
            enabled: true,
            previewDistance: 12,
            snapToObjects: true,
            snapToCanvas: true,
          })
          snapManagerRef.current = manager
          manager.rebuildIndex()
        })
        .catch((err) => {
          if (disposed) return
          console.error('Failed to load canvas data:', err)
        })
    } else {
      canvas.backgroundColor = '#ffffff'
      setBackgroundColor('#ffffff')
      historyRef.current?.init(canvas.toObject(['name']), {})
    }

    const templateWidth = template.format?.width || 800
    const templateHeight = template.format?.height || 600

    // Sub-element selection: detect clicks on children inside groups (#7)
    canvas.on('mouse:down', (e) => {
      // Start drag for snap manager
      snapManagerRef.current?.startDrag()

      if (e.subTargets && e.subTargets.length > 0) {
        const subTarget = e.subTargets[0]
        const name = (subTarget as any).name
        if (name && editableMap.has(name)) {
          setSelectedObject(subTarget)
          if (subTarget instanceof Textbox) {
            setTextContent(subTarget.text || '')
            setSelectedFont(subTarget.fontFamily || '')
          }
        }
      }
    })

    // Snapping + bounds constraint on object movement
    canvas.on('object:moving', (e) => {
      const obj = e.target
      if (!obj) return

      obj.setCoords()

      // Bounds constraint — keep object within canvas
      const coords = obj.getCoords()
      const xs = coords.map((p) => p.x)
      const ys = coords.map((p) => p.y)
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)

      let dx = 0
      let dy = 0
      if (minX < 0) dx = -minX
      else if (maxX > templateWidth) dx = templateWidth - maxX
      if (minY < 0) dy = -minY
      else if (maxY > templateHeight) dy = templateHeight - maxY

      if (dx !== 0 || dy !== 0) {
        obj.set({ left: (obj.left || 0) + dx, top: (obj.top || 0) + dy })
        obj.setCoords()
      }

      // Smart snapping
      const manager = snapManagerRef.current
      if (manager) {
        const currentZoom = canvas.getZoom()
        const guides = manager.detectGuides(obj, currentZoom)
        const snapResult = manager.applySnap(obj, guides, currentZoom)
        if (snapResult) {
          obj.set(snapResult.position)
          obj.setCoords()
        }
        const finalGuides = manager.detectGuides(obj, currentZoom)
        const svgLines = manager.renderGuides(finalGuides)
        setGuideLines(svgLines)
      }
    })

    // Clear guides and capture history on mouse up
    canvas.on('mouse:up', () => {
      snapManagerRef.current?.endDrag()
      setGuideLines([])
    })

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

    // Capture history on meaningful modifications
    canvas.on('object:modified', () => {
      captureHistory()
      snapManagerRef.current?.rebuildIndex()
    })

    // Enforce minFontSize / maxFontSize constraints on scaling (#8)
    canvas.on('object:scaling', (e) => {
      const obj = e.target
      if (!obj || !(obj instanceof Textbox)) return
      const name = (obj as any).name || ''
      const config = editableMap.get(name)
      if (!config) return
      const fontSize = obj.fontSize || 16
      const effectiveSize = fontSize * (obj.scaleY || 1)
      if (config.constraints.minFontSize && effectiveSize < config.constraints.minFontSize) {
        const minScale = config.constraints.minFontSize / fontSize
        obj.set({ scaleX: minScale, scaleY: minScale })
      }
      if (config.constraints.maxFontSize && effectiveSize > config.constraints.maxFontSize) {
        const maxScale = config.constraints.maxFontSize / fontSize
        obj.set({ scaleX: maxScale, scaleY: maxScale })
      }
    })

    return () => {
      disposed = true
      snapManagerRef.current = null
      canvas.dispose()
    }
  }, [template, editableMap, lockedSet, captureHistory])

  // Compute sub-element highlight when a child inside a group is selected
  useEffect(() => {
    const canvas = fabricRef.current
    const computeHighlight = () => {
      if (!canvas || !selectedObject) {
        setSubElementHighlight(null)
        return
      }
      const z = canvas.getZoom()
      // Check if selectedObject is a sub-element inside a group
      for (const obj of canvas.getObjects()) {
        if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
          const child = (obj as any)._objects.find(
            (c: any) => c === selectedObject || c.name === (selectedObject as any).name,
          )
          if (child) {
            const matrix = child.calcTransformMatrix()
            const w = (child.width || 0) * (child.scaleX || 1)
            const h = (child.height || 0) * (child.scaleY || 1)
            const cx = matrix[4]
            const cy = matrix[5]
            const angle = child.getTotalAngle?.() ?? child.angle ?? 0
            setSubElementHighlight({
              cx: cx * z,
              cy: cy * z,
              width: w * z,
              height: h * z,
              angle,
            })
            return
          }
        }
      }
      setSubElementHighlight(null)
    }

    computeHighlight()

    if (!canvas) return
    canvas.on('object:moving', computeHighlight)
    canvas.on('object:scaling', computeHighlight)
    canvas.on('object:rotating', computeHighlight)
    canvas.on('object:modified', computeHighlight)

    return () => {
      canvas.off('object:moving', computeHighlight)
      canvas.off('object:scaling', computeHighlight)
      canvas.off('object:rotating', computeHighlight)
      canvas.off('object:modified', computeHighlight)
    }
  }, [selectedObject])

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
      setDisplayZoom(Math.round(finalScale * 100))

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

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      const canvas = fabricRef.current
      if (!canvas) return

      // Ctrl/Cmd shortcuts
      if (e.ctrlKey || e.metaKey) {
        // Ctrl+Z / Ctrl+Shift+Z — Undo / Redo
        if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault()
          if (e.shiftKey) {
            if (canRedo) redo()
          } else {
            if (canUndo) undo()
          }
          return
        }
        // Ctrl+Y — Redo (Windows)
        if (e.key === 'y' && !e.shiftKey) {
          e.preventDefault()
          if (canRedo) redo()
          return
        }
      }

      // Escape — Deselect
      if (e.key === 'Escape') {
        canvas.discardActiveObject()
        canvas.renderAll()
        setSelectedObject(null)
        return
      }

      // Arrow keys — Nudge selected editable object
      const activeObject = canvas.getActiveObject()
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && activeObject) {
        // Only nudge if object has canMove permission
        const name = (activeObject as any).name || ''
        const config = editableMap.get(name)
        if (!config?.permissions.canMove) return

        e.preventDefault()
        const nudge = e.shiftKey ? 10 : 1
        const templateWidth = template.format?.width || 800
        const templateHeight = template.format?.height || 600

        const currentLeft = activeObject.left || 0
        const currentTop = activeObject.top || 0
        let newLeft = currentLeft
        let newTop = currentTop

        switch (e.key) {
          case 'ArrowUp':
            newTop -= nudge
            break
          case 'ArrowDown':
            newTop += nudge
            break
          case 'ArrowLeft':
            newLeft -= nudge
            break
          case 'ArrowRight':
            newLeft += nudge
            break
        }

        activeObject.set({ left: newLeft, top: newTop })
        activeObject.setCoords()

        // Bounds check
        const coords = activeObject.getCoords()
        const xs = coords.map((p) => p.x)
        const ys = coords.map((p) => p.y)
        let dx = 0,
          dy = 0
        if (Math.min(...xs) < 0) dx = -Math.min(...xs)
        else if (Math.max(...xs) > templateWidth) dx = templateWidth - Math.max(...xs)
        if (Math.min(...ys) < 0) dy = -Math.min(...ys)
        else if (Math.max(...ys) > templateHeight) dy = templateHeight - Math.max(...ys)

        if (dx !== 0 || dy !== 0) {
          activeObject.set({ left: newLeft + dx, top: newTop + dy })
        }

        canvas.renderAll()
        captureHistory(false)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [canUndo, canRedo, undo, redo, editableMap, template.format, captureHistory])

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
      hasControls: !!(permissions.canResize || permissions.canRotate),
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

  // Get editable info for selected object (#3 — removed stale useCallback)
  const getEditableInfo = () => {
    if (!selectedObject) return null
    const objName = selectedObject.name || ''
    return editableMap.get(objName) || null
  }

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
    captureHistory(false)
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
    captureHistory()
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
    captureHistory()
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
        // Preserve z-order: insert at same index (#11)
        const zIndex = canvas.getObjects().indexOf(selectedObject)
        canvas.remove(selectedObject)
        canvas.insertAt(zIndex, img as any)
        canvas.setActiveObject(img)
        canvas.renderAll()
        captureHistory()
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
        toast.success(t('creationSaved'))
        setHasUnsavedChanges(false)
        router.push(`/my-creations/${data.doc.id}/edit`)
      } else {
        toast.error(t('saveFailed'))
      }
    } catch (error) {
      console.error('Failed to save:', error)
      toast.error(t('networkError'))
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

  // Get allowed fonts for selected object (#9)
  const getAllowedFonts = () => {
    if (!editableInfo?.constraints.allowedFonts) return typographySpecs

    const allowedIds = editableInfo.constraints.allowedFonts
    if (typeof allowedIds[0] === 'string') {
      return typographySpecs.filter((s) => (allowedIds as string[]).includes(String(s.id)))
    }
    return allowedIds as TypographySpec[]
  }

  const currentZoom = fabricRef.current?.getZoom() ?? 1

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-4 py-2">
        <h1 className="sr-only">{creationName}</h1>
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => router.back()} aria-label={t('back')}>
            <IconArrowLeft className="h-5 w-5" />
          </Button>
          <Input
            value={creationName}
            onChange={(e) => setCreationName(e.target.value)}
            className="w-64"
          />
          <div className="flex items-center gap-1 border-l pl-4">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={undo}
              disabled={!canUndo}
              title={t('undo')}
            >
              <IconArrowBackUp className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={redo}
              disabled={!canRedo}
              title={t('redo')}
            >
              <IconArrowForwardUp className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setExportOpen(true)}>
            <IconDownload className="mr-2 h-4 w-4" />
            {t('export')}
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            <IconDeviceFloppy className="mr-2 h-4 w-4" />
            {saving ? t('saving') : t('save')}
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Canvas area */}
        {/* m-auto (not justify/items-center) keeps an overflowing canvas fully scrollable */}
        <div
          ref={containerRef}
          className="flex min-h-0 w-full flex-1 overflow-auto bg-muted/50 p-8"
        >
          <div
            className="relative m-auto shrink-0 shadow-lg"
            style={
              backgroundColor === null
                ? {
                    backgroundImage: 'repeating-conic-gradient(#d4d4d4 0% 25%, #ffffff 0% 50%)',
                    backgroundSize: '16px 16px',
                  }
                : undefined
            }
          >
            <canvas ref={canvasRef} />
            {/* Sub-element highlight overlay */}
            {subElementHighlight && (
              <svg
                className="pointer-events-none absolute left-0 top-0"
                style={{
                  width: (template.format?.width || 800) * currentZoom,
                  height: (template.format?.height || 600) * currentZoom,
                }}
              >
                <rect
                  x={subElementHighlight.cx - subElementHighlight.width / 2}
                  y={subElementHighlight.cy - subElementHighlight.height / 2}
                  width={subElementHighlight.width}
                  height={subElementHighlight.height}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={1.5}
                  strokeDasharray="4,3"
                  rx={1}
                  transform={`rotate(${subElementHighlight.angle}, ${subElementHighlight.cx}, ${subElementHighlight.cy})`}
                />
              </svg>
            )}
            {/* Smart alignment guides overlay */}
            {guideLines.length > 0 && (
              <svg
                className="pointer-events-none absolute left-0 top-0"
                style={{
                  width: (template.format?.width || 800) * currentZoom,
                  height: (template.format?.height || 600) * currentZoom,
                }}
              >
                {guideLines.map((line, i) => (
                  <line
                    key={`guide-${i}`}
                    x1={line.x1 * currentZoom}
                    y1={line.y1 * currentZoom}
                    x2={line.x2 * currentZoom}
                    y2={line.y2 * currentZoom}
                    stroke={line.color}
                    strokeWidth={line.strokeWidth}
                    strokeDasharray={line.strokeDasharray}
                    className={line.className}
                  />
                ))}
              </svg>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <aside className="w-80 shrink-0 border-l bg-background p-4 overflow-y-auto overflow-x-hidden">
          {selectedObject ? (
            <div className="space-y-6">
              <div>
                <h3 className="mb-2 font-semibold">
                  {editableInfo?.label || selectedObject.name || t('selectedElement')}
                </h3>
                {editableInfo ? (
                  <div className="flex items-center gap-1 text-xs text-green-600">
                    <IconLockOpen className="h-3 w-3" />
                    {t('editable')}
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <IconLock className="h-3 w-3" />
                    {t('locked')}
                  </div>
                )}
              </div>

              {/* Text editing */}
              {isTextSelected && editableInfo?.permissions.canEditContent && (
                <div className="space-y-2">
                  <label className="text-sm font-medium">{t('textContent')}</label>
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
                    {t('color')}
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
                      )),
                    )}
                  </div>
                </div>
              )}

              {/* Image replacement */}
              {isImageSelected && editableInfo?.permissions.canEditContent && (
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <IconPhoto className="h-4 w-4" />
                    {t('replaceImage')}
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
                    {t('font')}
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
                    <option value="">{t('selectFont')}</option>
                    {getAllowedFonts().map((spec) => (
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
              <p className="text-sm">{t('selectElement')}</p>
              <p className="mt-2 text-xs">{t('highlightedOnly')}</p>
            </div>
          )}

          {/* Template info */}
          <div className="mt-8 border-t pt-4">
            <h4 className="mb-2 text-sm font-medium">{t('templateInfo')}</h4>
            <dl className="space-y-1 text-xs">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('size')}</dt>
                <dd>
                  {template.format?.width} × {template.format?.height} px
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('category')}</dt>
                <dd>{tTemplates(`categories.${CATEGORY_KEYS[template.category]}`)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">{t('editableElements')}</dt>
                <dd>{template.editableElements?.length || 0}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>

      {/* Status bar with zoom controls */}
      <div className="flex h-10 shrink-0 items-center justify-between border-t bg-muted/30 px-4 text-sm">
        {/* Left side - Canvas info */}
        <div className="flex items-center gap-4 text-muted-foreground">
          <span>
            {template.format?.width || 800} × {template.format?.height || 600} px
          </span>
        </div>

        {/* Center - Save status */}
        <div className="flex items-center gap-2">
          {saving ? (
            <>
              <IconLoader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              <span className="text-muted-foreground">{t('saving')}</span>
            </>
          ) : hasUnsavedChanges ? (
            <>
              <IconDeviceFloppy className="h-4 w-4 text-amber-500" />
              <span className="text-amber-500">{t('unsavedChanges')}</span>
            </>
          ) : (
            <>
              <IconCheck className="h-4 w-4 text-green-500" />
              <span className="text-green-500">{t('saved')}</span>
            </>
          )}
        </div>

        {/* Right side - Zoom controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => setZoom(100)}
            disabled={zoom === 100}
            title={tStatus('fitTooltip')}
          >
            {tStatus('fit')}
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setZoom((z) => Math.max(10, z - 10))}
            disabled={zoom <= 10}
            aria-label={tStatus('zoomOut')}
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
              aria-label={tStatus('zoomLevel')}
            />
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => setZoom((z) => Math.min(400, z + 10))}
            disabled={zoom >= 400}
            aria-label={tStatus('zoomIn')}
          >
            <IconPlus className="h-3.5 w-3.5" />
          </Button>

          <span className="w-12 text-right tabular-nums">{displayZoom}%</span>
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
