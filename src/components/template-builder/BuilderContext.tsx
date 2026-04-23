'use client'

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useEffect,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from 'react'
import type { Canvas as FabricCanvas, FabricObject } from 'fabric'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'
import { debounce, getDeviceMemory } from '@/lib/utils'
import { useCanvasHistory } from '@/lib/hooks/useCanvasHistory'
import { toast } from 'sonner'

// Element configuration for editable/locked elements
export interface ElementConfig {
  type: 'editable' | 'locked'
  permissions?: string[] // 'move', 'resize', 'rotate', 'editText', 'changeColor', 'delete'
  constraints?: {
    required?: boolean
    minWidth?: number
    maxWidth?: number
    minHeight?: number
    maxHeight?: number
    maxCharacters?: number
    minFontSize?: number
    maxFontSize?: number
    allowedColors?: string[]
    allowedFonts?: string[]
  }
  lockReason?: string
}

// Object info for layers panel
export interface ObjectInfo {
  id: string
  name: string
  type: string
  visible: boolean
  locked: boolean
  children?: ObjectInfo[]
}

interface BuilderContextValue {
  // Canvas reference
  canvas: FabricCanvas | null
  setCanvas: (canvas: FabricCanvas | null) => void

  // Selection state
  selectedObjectId: string | null
  selectedObject: FabricObject | null
  setSelectedObjectId: (id: string | null) => void

  // Objects list (for layers panel)
  objects: ObjectInfo[]
  refreshObjects: () => void

  // Element configurations
  elementConfigs: Record<string, ElementConfig>
  setElementConfig: (id: string, config: ElementConfig) => void
  getElementConfig: (id: string) => ElementConfig | undefined

  // Canvas background color (null = transparent)
  backgroundColor: string | null
  updateBackgroundColor: (color: string | null) => void
  syncBackgroundColor: (color: string | null) => void

  // Zoom
  zoom: number
  setZoom: Dispatch<SetStateAction<number>>

  // Undo/Redo
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  captureHistory: (label?: string, immediate?: boolean) => void

  // Grid
  gridEnabled: boolean
  setGridEnabled: (enabled: boolean) => void
  gridSpacing: number
  setGridSpacing: (spacing: number) => void

  // Smart snapping
  snapEnabled: boolean
  setSnapEnabled: (enabled: boolean) => void
  snapThreshold: number
  setSnapThreshold: (threshold: number) => void

  // Saving state
  hasUnsavedChanges: boolean
  setHasUnsavedChanges: (value: boolean) => void
  isSaving: boolean
  lastSavedAt: Date | null
  localDraftSavedAt: Date | null

  // Actions
  save: () => Promise<void>
  publish: () => Promise<void>
  addObject: (info: { id: string; type: string; name: string }) => void
  deleteObject: (id: string) => void
  duplicateObject: (id: string) => void
  bringForward: (id: string) => void
  sendBackward: (id: string) => void
  bringToFront: (id: string) => void
  sendToBack: (id: string) => void

  // Template reference
  template: Template

  // Brand data
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]

  // Builder mode
  builderMode: 'design' | 'configure'
  setBuilderMode: (mode: 'design' | 'configure') => void
  showConstraints: boolean
  setShowConstraints: (show: boolean) => void
}

const BuilderContext = createContext<BuilderContextValue | null>(null)

export function useBuilder() {
  const context = useContext(BuilderContext)
  if (!context) {
    throw new Error('useBuilder must be used within BuilderProvider')
  }
  return context
}

interface BuilderProviderProps {
  children: ReactNode
  template: Template
  colorPalettes?: ColorPalette[]
  typographySpecs?: TypographySpec[]
}

export function BuilderProvider({
  children,
  template,
  colorPalettes = [],
  typographySpecs = [],
}: BuilderProviderProps) {
  const [canvas, setCanvas] = useState<FabricCanvas | null>(null)
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null)
  const [objects, setObjects] = useState<ObjectInfo[]>([])
  const [elementConfigs, setElementConfigs] = useState<Record<string, ElementConfig>>({})
  const [backgroundColor, setBackgroundColor] = useState<string | null>('#ffffff')
  const [zoom, setZoom] = useState(100)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [localDraftSavedAt, setLocalDraftSavedAt] = useState<Date | null>(null)

  // Grid state
  const [gridEnabled, setGridEnabled] = useState(false)
  const [gridSpacing, setGridSpacing] = useState(16)

  // Snap state
  const [snapEnabled, setSnapEnabled] = useState(true)
  const [snapThreshold, setSnapThreshold] = useState(8)

  // Builder mode
  const [builderMode, setBuilderMode] = useState<'design' | 'configure'>('design')
  const [showConstraints, setShowConstraints] = useState(false)

  const autoSaveTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Initialize element configs from template
  useEffect(() => {
    const configs: Record<string, ElementConfig> = {}

    // Load editable elements
    if (template.editableElements) {
      for (const elem of template.editableElements) {
        const permissions: string[] = []
        if (elem.permissions?.canMove) permissions.push('move')
        if (elem.permissions?.canResize) permissions.push('resize')
        if (elem.permissions?.canRotate) permissions.push('rotate')
        if (elem.permissions?.canEditContent) permissions.push('editText')
        if (elem.permissions?.canChangeColor) permissions.push('changeColor')
        if (elem.permissions?.canChangeFont) permissions.push('changeFont')

        configs[elem.elementId] = {
          type: 'editable',
          permissions,
          constraints: {
            maxCharacters: elem.constraints?.maxCharacters ?? undefined,
            minFontSize: elem.constraints?.minFontSize ?? undefined,
            maxFontSize: elem.constraints?.maxFontSize ?? undefined,
            allowedColors:
              elem.constraints?.allowedColors?.map((c: unknown) =>
                typeof c === 'string'
                  ? c
                  : String(typeof c === 'object' && c !== null && 'id' in c ? c.id : c),
              ) ?? undefined,
            allowedFonts:
              elem.constraints?.allowedFonts?.map((f: unknown) =>
                typeof f === 'string'
                  ? f
                  : String(typeof f === 'object' && f !== null && 'id' in f ? f.id : f),
              ) ?? undefined,
          },
        }
      }
    }

    // Load locked elements
    if (template.lockedElements) {
      for (const elem of template.lockedElements) {
        configs[elem.elementId] = {
          type: 'locked',
          lockReason: elem.reason ?? undefined,
        }
      }
    }

    setElementConfigs(configs)
  }, [template])

  // Auto-save to localStorage
  useEffect(() => {
    if (!hasUnsavedChanges || !canvas) return

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current)
    }

    autoSaveTimerRef.current = setTimeout(() => {
      try {
        // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
        const canvasJSON = canvas.toObject(['name'])

        localStorage.setItem(
          `template-builder-${template.id}`,
          JSON.stringify({
            canvasJSON,
            elementConfigs,
            savedAt: Date.now(),
          }),
        )
        setLocalDraftSavedAt(new Date())
      } catch (err) {
        console.warn('[Auto-save] localStorage unavailable:', err)
        toast.warning(
          'Auto-save unavailable — storage may be full. Save manually to keep your changes.',
          {
            duration: 8000,
            id: 'autosave-storage-error',
          },
        )
      }
    }, 30000) // 30 seconds

    return () => {
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
      }
    }
  }, [hasUnsavedChanges, canvas, elementConfigs, template.id])

  // Save on blur
  useEffect(() => {
    const handleBlur = () => {
      if (hasUnsavedChanges && canvas) {
        try {
          // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
          const canvasJSON = canvas.toObject(['name'])

          localStorage.setItem(
            `template-builder-${template.id}`,
            JSON.stringify({
              canvasJSON,
              elementConfigs,
              savedAt: Date.now(),
            }),
          )
          setLocalDraftSavedAt(new Date())
        } catch (err) {
          console.warn('[Auto-save] localStorage unavailable on blur:', err)
        }
      }
    }

    window.addEventListener('blur', handleBlur)
    return () => window.removeEventListener('blur', handleBlur)
  }, [hasUnsavedChanges, canvas, elementConfigs, template.id])

  const refreshObjects = useCallback(() => {
    if (!canvas) return

    const mapObject = (obj: FabricObject, index: number): ObjectInfo => {
      const info: ObjectInfo = {
        id: (obj as any).name || `object-${index}`,
        name: (obj as any).name || `${obj.type}-${index}`,
        type: obj.type || 'unknown',
        visible: obj.visible !== false,
        locked: obj.selectable === false,
      }
      // Include children for group objects
      if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
        const children = (obj as any)._objects as FabricObject[]
        if (children?.length) {
          info.children = children.map((child, i) => mapObject(child, i))
        }
      }
      return info
    }

    const canvasObjects = canvas.getObjects()
    const objectsList = canvasObjects.map((obj, index) => mapObject(obj, index))

    setObjects(objectsList)
  }, [canvas])

  // Undo/Redo with new history manager (must come after refreshObjects is defined)
  const {
    undo,
    redo,
    canUndo,
    canRedo,
    captureHistory,
    initHistory,
    startDrag,
    endDrag,
    isRestoringRef,
  } = useCanvasHistory(canvas, elementConfigs, setElementConfigs, refreshObjects)

  const selectedObject =
    canvas?.getObjects().find((obj) => (obj as any).name === selectedObjectId) || null

  const setElementConfig = useCallback((id: string, config: ElementConfig) => {
    setElementConfigs((prev) => ({
      ...prev,
      [id]: config,
    }))
    setHasUnsavedChanges(true)
  }, [])

  const getElementConfig = useCallback((id: string) => elementConfigs[id], [elementConfigs])

  // Update background color on canvas (user action - marks unsaved)
  const updateBackgroundColor = useCallback(
    (color: string | null) => {
      if (!canvas) return
      canvas.backgroundColor = color || ''
      canvas.renderAll()
      setBackgroundColor(color)
      setHasUnsavedChanges(true)
    },
    [canvas],
  )

  // Sync background color from canvas (e.g., after loading from JSON - no unsaved mark)
  const syncBackgroundColor = useCallback((color: string | null) => {
    setBackgroundColor(color)
  }, [])

  /**
   * Generate a preview thumbnail from the canvas and upload it
   * Client-side: Uses the actual rendered canvas (with fonts/images)
   * Server-side: Would use skeleton transformation (no fonts/images needed)
   */
  const generatePreviewThumbnail = async (
    sourceCanvas: FabricCanvas,
    templateId: string | number,
    format?: { width?: number | null; height?: number | null } | null,
  ) => {
    // Calculate scale to create a reasonably sized thumbnail
    const maxDimension = 600 // Max thumbnail dimension
    const canvasWidth = format?.width || sourceCanvas.width || 800
    const canvasHeight = format?.height || sourceCanvas.height || 600
    const scale = Math.min(maxDimension / canvasWidth, maxDimension / canvasHeight, 0.5)

    // Export the actual canvas as PNG at reduced scale
    // This works client-side because fonts and images are already loaded
    const dataUrl = sourceCanvas.toDataURL({
      format: 'png',
      quality: 0.8,
      multiplier: scale,
    })

    // Convert data URL to Blob with correct MIME type
    // We need to manually parse the data URL to ensure correct type
    const base64Data = dataUrl.split(',')[1]
    const binaryData = atob(base64Data)
    const arrayBuffer = new Uint8Array(binaryData.length)
    for (let i = 0; i < binaryData.length; i++) {
      arrayBuffer[i] = binaryData.charCodeAt(i)
    }
    const blob = new Blob([arrayBuffer], { type: 'image/png' })

    // Create FormData for upload
    // Payload expects file metadata as JSON in the _payload field
    const formData = new FormData()
    formData.append('file', blob, `template-${templateId}-preview.png`)
    formData.append(
      '_payload',
      JSON.stringify({
        alt: `Preview thumbnail for template ${templateId}`,
        folder: 'thumbnails',
        visibility: 'public',
      }),
    )

    // Upload to media collection
    const uploadResponse = await fetch('/api/media', {
      method: 'POST',
      body: formData,
    })

    if (!uploadResponse.ok) {
      const errorData = await uploadResponse.json().catch(() => ({}))
      console.error('[Preview] Upload failed:', uploadResponse.status, errorData)
      throw new Error(`Failed to upload preview thumbnail: ${JSON.stringify(errorData)}`)
    }

    const mediaDoc = await uploadResponse.json()
    const thumbnailId = mediaDoc.doc?.id || mediaDoc.id

    // Update template with new thumbnail
    const updateResponse = await fetch(`/api/v1/templates/${templateId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        thumbnail: thumbnailId,
      }),
    })

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text()
      console.error('[Preview] Template update failed:', errorText)
      throw new Error(`Failed to update template thumbnail: ${errorText}`)
    }
  }

  const save = useCallback(async () => {
    if (!canvas) return

    setIsSaving(true)
    try {
      // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
      const canvasJSON = canvas.toObject(['name'])

      // Convert element configs to template format.
      // Filter to only include configs for objects that still exist on the canvas
      // to prevent stale configs from drifted deletes being saved.
      const canvasObjectIds = new Set(
        canvas
          .getObjects()
          .map((o) => (o as any).name)
          .filter(Boolean),
      )

      const editableElements: Array<{
        elementId: string
        elementType: string
        label: string
        permissions: {
          canEditContent: boolean
          canMove: boolean
          canResize: boolean
          canRotate: boolean
          canChangeColor: boolean
          canChangeFont: boolean
        }
        constraints: {
          maxCharacters?: number
          minFontSize?: number
          maxFontSize?: number
          allowedColors?: number[]
          allowedFonts?: number[]
        }
      }> = []
      const lockedElements: Array<{
        elementId: string
        reason?: string
      }> = []

      Object.entries(elementConfigs).forEach(([id, config]) => {
        // Skip configs for objects that no longer exist on canvas (drift guard)
        if (!canvasObjectIds.has(id)) return

        if (config.type === 'editable') {
          const permissions = config.permissions || []
          editableElements.push({
            elementId: id,
            elementType: 'text', // Default - would be better to get from canvas object
            label: id,
            permissions: {
              canEditContent: permissions.includes('editText'),
              canMove: permissions.includes('move'),
              canResize: permissions.includes('resize'),
              canRotate: permissions.includes('rotate'),
              canChangeColor: permissions.includes('changeColor'),
              canChangeFont: permissions.includes('changeFont'),
            },
            constraints: {
              maxCharacters: config.constraints?.maxCharacters,
              minFontSize: config.constraints?.minFontSize,
              maxFontSize: config.constraints?.maxFontSize,
              allowedColors: config.constraints?.allowedColors?.map(Number),
              allowedFonts: config.constraints?.allowedFonts?.map(Number),
            },
          })
        } else if (config.type === 'locked') {
          lockedElements.push({
            elementId: id,
            reason: config.lockReason,
          })
        }
      })

      const response = await fetch(`/api/v1/templates/${template.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          canvasData: canvasJSON,
          editableElements,
          lockedElements,
        }),
      })

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}))
        const detail = errorBody?.error || errorBody?.message || response.statusText
        throw new Error(`Failed to save template: ${response.status} ${detail}`)
      }

      // Generate preview thumbnail if autoGeneratePreview is enabled
      const updatedTemplate = await response.json()
      if (updatedTemplate.autoGeneratePreview !== false) {
        try {
          await generatePreviewThumbnail(canvas, template.id, template.format)
        } catch (previewError) {
          console.warn('Failed to generate preview thumbnail:', previewError)
          toast.warning('Template saved, but preview thumbnail could not be updated.', {
            duration: 5000,
          })
          // Don't fail the save operation if preview generation fails
        }
      }

      setHasUnsavedChanges(false)
      setLastSavedAt(new Date())

      // Cancel any pending auto-save timer so it doesn't write stale data back
      // to localStorage after the server save has already cleared it.
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current)
        autoSaveTimerRef.current = null
      }

      // Clear local storage draft
      try {
        localStorage.removeItem(`template-builder-${template.id}`)
      } catch {
        // Non-blocking — storage may be unavailable in private mode
      }
    } finally {
      setIsSaving(false)
    }
  }, [canvas, elementConfigs, template.id])

  const publish = useCallback(async () => {
    // Prevent publishing an empty canvas
    if (!canvas || canvas.getObjects().length === 0) {
      toast.error('Cannot publish an empty canvas. Add at least one element before publishing.')
      return
    }

    await save()

    const response = await fetch(`/api/v1/templates/${template.id}/publish`, {
      method: 'POST',
    })

    if (!response.ok) {
      throw new Error('Failed to publish template')
    }
  }, [canvas, save, template.id])

  const addObject = useCallback(
    (info: { id: string; type: string; name: string }) => {
      refreshObjects()
      setHasUnsavedChanges(true)
      setSelectedObjectId(info.id)
    },
    [refreshObjects],
  )

  const deleteObject = useCallback(
    (id: string) => {
      if (!canvas) return

      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        canvas.remove(obj)
        canvas.renderAll()
        if (selectedObjectId === id) {
          setSelectedObjectId(null)
        }
        refreshObjects()
        setHasUnsavedChanges(true)

        // Remove config
        setElementConfigs((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
      }
    },
    [canvas, selectedObjectId, refreshObjects],
  )

  const duplicateObject = useCallback(
    (id: string) => {
      if (!canvas) return

      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        obj
          .clone()
          .then((cloned: FabricObject) => {
            const newId = `${(obj as any).name}-copy-${Date.now()}`
            ;(cloned as any).name = newId
            cloned.set({
              left: (cloned.left || 0) + 20,
              top: (cloned.top || 0) + 20,
            })
            canvas.add(cloned)
            canvas.setActiveObject(cloned)
            canvas.renderAll()
            setSelectedObjectId(newId)
            refreshObjects()
            setHasUnsavedChanges(true)
          })
          .catch((err: unknown) => {
            console.error('[Builder] Failed to duplicate object:', err)
            toast.error('Could not duplicate the element.')
          })
      }
    },
    [canvas, refreshObjects],
  )

  const bringForward = useCallback(
    (id: string) => {
      if (!canvas) return
      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        canvas.bringObjectForward(obj)
        canvas.renderAll()
        refreshObjects()
        setHasUnsavedChanges(true)
      }
    },
    [canvas, refreshObjects],
  )

  const sendBackward = useCallback(
    (id: string) => {
      if (!canvas) return
      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        canvas.sendObjectBackwards(obj)
        canvas.renderAll()
        refreshObjects()
        setHasUnsavedChanges(true)
      }
    },
    [canvas, refreshObjects],
  )

  const bringToFront = useCallback(
    (id: string) => {
      if (!canvas) return
      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        canvas.bringObjectToFront(obj)
        canvas.renderAll()
        refreshObjects()
        setHasUnsavedChanges(true)
      }
    },
    [canvas, refreshObjects],
  )

  const sendToBack = useCallback(
    (id: string) => {
      if (!canvas) return
      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        canvas.sendObjectToBack(obj)
        canvas.renderAll()
        refreshObjects()
        setHasUnsavedChanges(true)
      }
    },
    [canvas, refreshObjects],
  )

  // Capture history on canvas modifications
  useEffect(() => {
    if (!canvas) return

    const handleModification = () => {
      captureHistory()
      if (!isRestoringRef.current) setHasUnsavedChanges(true)
    }

    const handleAdded = () => {
      captureHistory('Added object', true) // Immediate capture
      if (!isRestoringRef.current) setHasUnsavedChanges(true)
    }

    const handleRemoved = () => {
      captureHistory('Removed object', true) // Immediate capture
      if (!isRestoringRef.current) setHasUnsavedChanges(true)
    }

    canvas.on('object:added', handleAdded)
    canvas.on('object:modified', handleModification)
    canvas.on('object:removed', handleRemoved)

    return () => {
      canvas.off('object:added', handleAdded)
      canvas.off('object:modified', handleModification)
      canvas.off('object:removed', handleRemoved)
    }
  }, [canvas, captureHistory])

  // Initialize history when canvas loads
  useEffect(() => {
    if (!canvas) return

    const initializeHistory = async () => {
      const canvasData = canvas.toObject(['name'])
      initHistory(canvasData, elementConfigs)
    }

    initializeHistory()
  }, [canvas, initHistory])

  const value: BuilderContextValue = {
    canvas,
    setCanvas,
    selectedObjectId,
    selectedObject,
    setSelectedObjectId,
    objects,
    refreshObjects,
    elementConfigs,
    setElementConfig,
    getElementConfig,
    backgroundColor,
    updateBackgroundColor,
    syncBackgroundColor,
    zoom,
    setZoom,
    undo,
    redo,
    canUndo,
    canRedo,
    captureHistory,
    gridEnabled,
    setGridEnabled,
    gridSpacing,
    setGridSpacing,
    snapEnabled,
    setSnapEnabled,
    snapThreshold,
    setSnapThreshold,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    isSaving,
    lastSavedAt,
    localDraftSavedAt,
    save,
    publish,
    addObject,
    deleteObject,
    duplicateObject,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    template,
    colorPalettes,
    typographySpecs,
    builderMode,
    setBuilderMode,
    showConstraints,
    setShowConstraints,
  }

  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>
}
