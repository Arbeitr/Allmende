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
import type { Template } from '@/payload-types'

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
}

export function BuilderProvider({ children, template }: BuilderProviderProps) {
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
        
        configs[elem.elementId] = {
          type: 'editable',
          permissions,
          constraints: {
            maxCharacters: elem.constraints?.maxCharacters ?? undefined,
            allowedColors: elem.constraints?.allowedColors?.map((c: unknown) => typeof c === 'string' ? c : '') ?? undefined,
            allowedFonts: elem.constraints?.allowedFonts?.map((f: unknown) => typeof f === 'string' ? f : '') ?? undefined,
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
      // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
      const canvasJSON = canvas.toObject(['name'])
      
      localStorage.setItem(
        `template-builder-${template.id}`,
        JSON.stringify({
          canvasJSON,
          elementConfigs,
          savedAt: Date.now(),
        })
      )
      setLocalDraftSavedAt(new Date())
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
        // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
        const canvasJSON = canvas.toObject(['name'])
        
        localStorage.setItem(
          `template-builder-${template.id}`,
          JSON.stringify({
            canvasJSON,
            elementConfigs,
            savedAt: Date.now(),
          })
        )
        setLocalDraftSavedAt(new Date())
      }
    }

    window.addEventListener('blur', handleBlur)
    return () => window.removeEventListener('blur', handleBlur)
  }, [hasUnsavedChanges, canvas, elementConfigs, template.id])

  const refreshObjects = useCallback(() => {
    if (!canvas) return

    const canvasObjects = canvas.getObjects()
    const objectsList = canvasObjects.map((obj, index) => ({
      id: (obj as any).name || `object-${index}`,
      name: (obj as any).name || `${obj.type}-${index}`,
      type: obj.type || 'unknown',
      visible: obj.visible !== false,
      locked: obj.selectable === false,
    }))

    setObjects(objectsList)
  }, [canvas])

  const selectedObject = canvas?.getObjects().find(
    (obj) => (obj as any).name === selectedObjectId
  ) || null

  const setElementConfig = useCallback((id: string, config: ElementConfig) => {
    setElementConfigs((prev) => ({
      ...prev,
      [id]: config,
    }))
    setHasUnsavedChanges(true)
  }, [])

  const getElementConfig = useCallback(
    (id: string) => elementConfigs[id],
    [elementConfigs]
  )

  // Update background color on canvas (user action - marks unsaved)
  const updateBackgroundColor = useCallback(
    (color: string | null) => {
      if (!canvas) return
      canvas.backgroundColor = color || ''
      canvas.renderAll()
      setBackgroundColor(color)
      setHasUnsavedChanges(true)
    },
    [canvas]
  )

  // Sync background color from canvas (e.g., after loading from JSON - no unsaved mark)
  const syncBackgroundColor = useCallback((color: string | null) => {
    setBackgroundColor(color)
  }, [])

  const save = useCallback(async () => {
    if (!canvas) return

    setIsSaving(true)
    try {
      // Use toObject() to include 'name' property - toJSON() in Fabric.js 6.x doesn't accept parameters
      const canvasJSON = canvas.toObject(['name'])
      
      // DEBUG: Log the serialized canvas to verify name property is included
      console.log('Saving canvas JSON:', JSON.stringify(canvasJSON, null, 2))

      // Convert element configs to template format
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
          allowedColors?: string[]
          allowedFonts?: string[]
        }
      }> = []
      const lockedElements: Array<{
        elementId: string
        reason?: string
      }> = []

      Object.entries(elementConfigs).forEach(([id, config]) => {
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
              canChangeFont: false,
            },
            constraints: {
              maxCharacters: config.constraints?.maxCharacters,
              allowedColors: config.constraints?.allowedColors,
              allowedFonts: config.constraints?.allowedFonts,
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
        throw new Error('Failed to save template')
      }

      setHasUnsavedChanges(false)
      setLastSavedAt(new Date())

      // Clear local storage draft
      localStorage.removeItem(`template-builder-${template.id}`)
    } finally {
      setIsSaving(false)
    }
  }, [canvas, elementConfigs, template.id])

  const publish = useCallback(async () => {
    await save()

    const response = await fetch(`/api/v1/templates/${template.id}/publish`, {
      method: 'POST',
    })

    if (!response.ok) {
      throw new Error('Failed to publish template')
    }
  }, [save, template.id])

  const addObject = useCallback(
    (info: { id: string; type: string; name: string }) => {
      refreshObjects()
      setHasUnsavedChanges(true)
      setSelectedObjectId(info.id)
    },
    [refreshObjects]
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
    [canvas, selectedObjectId, refreshObjects]
  )

  const duplicateObject = useCallback(
    (id: string) => {
      if (!canvas) return

      const obj = canvas.getObjects().find((o) => (o as any).name === id)
      if (obj) {
        obj.clone().then((cloned: FabricObject) => {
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
      }
    },
    [canvas, refreshObjects]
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
    [canvas, refreshObjects]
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
    [canvas, refreshObjects]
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
    [canvas, refreshObjects]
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
    [canvas, refreshObjects]
  )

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
  }

  return <BuilderContext.Provider value={value}>{children}</BuilderContext.Provider>
}
