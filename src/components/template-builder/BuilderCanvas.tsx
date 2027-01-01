'use client'

import { useEffect, useRef, useCallback, useState, useMemo, useLayoutEffect } from 'react'
import { Canvas, FabricObject, ActiveSelection } from 'fabric'
import { useBuilder, type ElementConfig } from './BuilderContext'
import { throttle, getDeviceMemory, debounce } from '@/lib/utils'
import { SnapManager } from '@/lib/canvas/snapping'
import { BUILDER_SERIALIZED_PROPS } from '@/lib/canvas/serialization'
import type { SVGLineData } from '@/lib/canvas/snapping'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'
import { toast } from 'sonner'

interface BuilderCanvasProps {
  template: Template
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
}

// True if every value present in the draft equals the current state (drafts may predate newer serialized keys)
function matchesDraft(draft: unknown, current: unknown): boolean {
  if (draft === null || typeof draft !== 'object') return draft === current
  if (current === null || typeof current !== 'object') return false
  if (Array.isArray(draft)) {
    return (
      Array.isArray(current) &&
      draft.length === current.length &&
      draft.every((item, i) => matchesDraft(item, current[i]))
    )
  }
  return Object.entries(draft).every(([key, value]) =>
    matchesDraft(value, (current as Record<string, unknown>)[key]),
  )
}

export function BuilderCanvas({ template, colorPalettes, typographySpecs }: BuilderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderScheduledRef = useRef(false)
  const [snapManager, setSnapManager] = useState<SnapManager | null>(null)
  const [guideLines, setGuideLines] = useState<SVGLineData[]>([])
  const [isRestoringHistory, setIsRestoringHistory] = useState(false)
  const [announcement, setAnnouncement] = useState('')

  const {
    canvas,
    setCanvas,
    setSelectedObjectId,
    refreshObjects,
    setHasUnsavedChanges,
    zoom,
    setZoom,
    setDisplayZoom,
    selectedObjectId,
    deleteObject,
    duplicateObject,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    backgroundColor,
    syncBackgroundColor,
    undo,
    redo,
    canUndo,
    canRedo,
    captureHistory,
    markCanvasLoaded,
    setElementConfig,
    snapEnabled,
    snapThreshold,
    showConstraints,
    getElementConfig,
    objects,
  } = useBuilder()

  // Canvas event handlers are bound once per template; read live values via refs
  const snapEnabledRef = useRef(snapEnabled)
  const refreshObjectsRef = useRef(refreshObjects)
  useLayoutEffect(() => {
    snapEnabledRef.current = snapEnabled
    refreshObjectsRef.current = refreshObjects
  })

  // Batch canvas renders with RAF
  const scheduleRender = useCallback(() => {
    if (!canvas || renderScheduledRef.current) return
    renderScheduledRef.current = true

    requestAnimationFrame(() => {
      canvas.renderAll()
      renderScheduledRef.current = false
    })
  }, [canvas])

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current || !containerRef.current) return

    const width = template.format?.width || 800
    const height = template.format?.height || 600

    const fabricCanvas = new Canvas(canvasRef.current, {
      width,
      height,
      backgroundColor: '', // Will be set after loading canvasData or from context
      selection: true,
      preserveObjectStacking: true,
      renderOnAddRemove: false, // Manual render control
      skipOffscreen: true, // Performance optimization
      enableRetinaScaling: true, // High-DPI support
    })

    // Guard against React StrictMode double-mount disposing the canvas
    // while async loadFromJSON is still in-flight
    let disposed = false

    // Store template dimensions on canvas for access from other components
    ;(fabricCanvas as any)._templateWidth = width
    ;(fabricCanvas as any)._templateHeight = height

    // Store canvas in context
    setCanvas(fabricCanvas)

    // New templates are created with canvasData = {}; treat that like no data (white background)
    const hasCanvasData =
      !!template.canvasData &&
      typeof template.canvasData === 'object' &&
      Object.keys(template.canvasData as object).length > 0

    // Load existing canvas data
    if (hasCanvasData && fabricCanvas.getContext()) {
      fabricCanvas
        .loadFromJSON(template.canvasData as object)
        .then(() => {
          if (disposed || !fabricCanvas.getContext()) return

          // Sync background color from loaded canvas data
          const loadedBg = fabricCanvas.backgroundColor
          syncBackgroundColor(typeof loadedBg === 'string' && loadedBg !== '' ? loadedBg : null)

          // Render the canvas first
          fabricCanvas.renderAll()
          markCanvasLoaded(fabricCanvas)
          offerDraftRestore()

          // IMPORTANT: Refresh objects AFTER canvas is fully loaded
          // Schedule for next tick to ensure canvas state is fully updated
          requestAnimationFrame(() => {
            if (!disposed) refreshObjectsRef.current(fabricCanvas)
          })
        })
        .catch((err) => {
          if (disposed) return
          console.error('Failed to load canvas data:', err)
          toast.error('Failed to load template content. Your canvas may be empty.', {
            duration: 8000,
          })
          markCanvasLoaded(fabricCanvas)
          // Still try to refresh objects even on error
          refreshObjectsRef.current(fabricCanvas)
        })
    } else {
      // No existing data, set default white background
      fabricCanvas.backgroundColor = '#ffffff'
      syncBackgroundColor('#ffffff')
      fabricCanvas.renderAll()
      markCanvasLoaded(fabricCanvas)
      offerDraftRestore()
      // Refresh objects for empty canvas
      requestAnimationFrame(() => {
        refreshObjectsRef.current(fabricCanvas)
      })
    }

    // Offer to restore a local auto-save that is newer than the server version
    function offerDraftRestore() {
      const draftKey = `template-builder-${template.id}`
      let draft: {
        canvasJSON?: object
        elementConfigs?: Record<string, ElementConfig>
        savedAt?: number
      } | null = null
      try {
        draft = JSON.parse(localStorage.getItem(draftKey) || 'null')
      } catch {
        return
      }
      if (!draft?.canvasJSON || !draft.savedAt) return

      if (
        draft.savedAt <= new Date(template.updatedAt).getTime() ||
        matchesDraft(draft.canvasJSON, fabricCanvas.toObject(BUILDER_SERIALIZED_PROPS))
      ) {
        localStorage.removeItem(draftKey)
        return
      }

      const { canvasJSON, elementConfigs: draftConfigs } = draft
      toast('Unsaved changes from a previous session were found.', {
        id: `draft-restore-${template.id}`,
        duration: Infinity,
        action: {
          label: 'Restore',
          onClick: async () => {
            if (disposed) return
            await fabricCanvas.loadFromJSON(canvasJSON)
            if (disposed) return
            Object.entries(draftConfigs || {}).forEach(([id, config]) =>
              setElementConfig(id, config),
            )
            const restoredBg = fabricCanvas.backgroundColor
            syncBackgroundColor(
              typeof restoredBg === 'string' && restoredBg !== '' ? restoredBg : null,
            )
            fabricCanvas.renderAll()
            markCanvasLoaded(fabricCanvas)
            refreshObjectsRef.current(fabricCanvas)
            setHasUnsavedChanges(true)
          },
        },
        cancel: {
          label: 'Discard',
          onClick: () => localStorage.removeItem(draftKey),
        },
      })
    }

    // Selection events
    const disposers: Array<() => void> = []
    disposers.push(
      fabricCanvas.on('selection:created', (e) => {
        const selected = e.selected?.[0]
        if (selected) {
          setSelectedObjectId((selected as any).name || null)
        }
      }),
      fabricCanvas.on('selection:updated', (e) => {
        const selected = e.selected?.[0]
        if (selected) {
          setSelectedObjectId((selected as any).name || null)
        }
      }),
      fabricCanvas.on('selection:cleared', () => {
        setSelectedObjectId(null)
      }),
      // Sub-target selection: when clicking a child inside an interactive group
      fabricCanvas.on('mouse:down', (e) => {
        if (e.subTargets && e.subTargets.length > 0) {
          const subTarget = e.subTargets[0]
          const name = (subTarget as any).name
          if (name) {
            setSelectedObjectId(name)
          }
        }
      }),
    )

    // Constrain objects within canvas bounds during movement
    const templateWidth = template.format?.width || 800
    const templateHeight = template.format?.height || 600

    // Initialize SnapManager with simplified binary snapping
    const manager = new SnapManager(fabricCanvas, {
      enabled: snapEnabled,
      previewDistance: Math.round(snapThreshold * 1.5),
      magneticDistance: snapThreshold,
      snapToObjects: snapEnabled,
      snapToCanvas: snapEnabled,
      debug: process.env.NODE_ENV === 'development',
    })
    setSnapManager(manager)
    manager.rebuildIndex()

    // Handle mouse down (start drag)
    disposers.push(
      fabricCanvas.on('mouse:down', () => {
        manager.startDrag()
      }),
    )

    disposers.push(
      fabricCanvas.on('object:moving', (e) => {
        const obj = e.target
        if (!obj) return

        // 1. Update coordinates to get accurate corner positions
        obj.setCoords()

        // Check for keyboard modifiers
        const isShiftPressed = e.e?.shiftKey

        // 2. Bounds constraint FIRST — keep object within canvas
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
          obj.set({
            left: (obj.left || 0) + dx,
            top: (obj.top || 0) + dy,
          })
          obj.setCoords()
        }

        // 3. Snap detection + apply (on bounded position)
        const currentZoom = fabricCanvas.getZoom()

        if (snapEnabledRef.current && !isShiftPressed) {
          // Detect guides at bounded position
          const guides = manager.detectGuides(obj, currentZoom)
          const snapResult = manager.applySnap(obj, guides, currentZoom)

          if (snapResult) {
            obj.set(snapResult.position)
            obj.setCoords()
          }

          // 4. Re-detect guides at snapped position for accurate rendering
          const finalGuides = manager.detectGuides(obj, currentZoom)

          // 5. Render guides from post-snap position
          const svgLines = manager.renderGuides(finalGuides)
          setGuideLines(svgLines)
        } else {
          // Snapping disabled - clear guides
          setGuideLines([])
        }
      }),
    )

    // History is captured on object:modified (BuilderContext), not on every mouse up
    disposers.push(
      fabricCanvas.on('mouse:up', () => {
        manager.endDrag()
        setGuideLines([])
      }),
      fabricCanvas.on('object:modified', () => {
        refreshObjectsRef.current(fabricCanvas)
        manager.clearGuides()
        setGuideLines([])
        debouncedRebuild()
      }),
    )

    // Debounced rebuild for spatial index
    const debouncedRebuild = debounce(100, () => {
      manager.rebuildIndex()
    })

    disposers.push(
      fabricCanvas.on('object:added', () => {
        refreshObjectsRef.current(fabricCanvas)
        debouncedRebuild()
      }),
      fabricCanvas.on('object:removed', () => {
        refreshObjectsRef.current(fabricCanvas)
        debouncedRebuild()
      }),
    )

    setCanvas(fabricCanvas)

    // Cleanup
    return () => {
      disposed = true
      disposers.forEach((dispose) => dispose())
      toast.dismiss(`draft-restore-${template.id}`)
      manager.dispose()
      fabricCanvas.dispose()
      setCanvas(null)
    }
  }, [template.id]) // Only reinitialize when template changes

  useEffect(() => {
    snapManager?.updateConfig({
      magneticDistance: snapThreshold,
      previewDistance: Math.round(snapThreshold * 1.5),
    })
  }, [snapManager, snapThreshold])

  // Ensure objects list is refreshed when canvas becomes available
  useEffect(() => {
    if (!canvas) return

    // Refresh once when canvas is initially set
    // This catches cases where the async loadFromJSON might not trigger refreshObjects
    const timer = setTimeout(() => {
      refreshObjects()
    }, 150)

    return () => clearTimeout(timer)
  }, [canvas]) // Only depend on canvas, not refreshObjects to avoid loops

  // Fit canvas to container and handle zoom
  useEffect(() => {
    if (!canvas || !containerRef.current) return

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
  }, [canvas, zoom, template.format])

  // Keyboard shortcuts
  useEffect(() => {
    if (!canvas) return

    let undoRedoTimer: ReturnType<typeof setTimeout> | null = null
    const UNDO_REDO_DEBOUNCE_MS = 200

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't handle shortcuts when typing in inputs
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return
      }

      const activeObject = canvas.getActiveObject()
      const activeId = (activeObject as any)?.name

      // Delete / Backspace - Delete selected (including every member of a multi-selection)
      if ((e.key === 'Delete' || e.key === 'Backspace') && activeObject) {
        const targets =
          activeObject instanceof ActiveSelection ? activeObject.getObjects() : [activeObject]
        const ids = targets.map((o) => (o as any).name).filter(Boolean) as string[]
        if (ids.length === 0) return
        e.preventDefault()
        canvas.discardActiveObject()
        ids.forEach((id) => deleteObject(id))
        return
      }

      // Ctrl/Cmd shortcuts
      if (e.ctrlKey || e.metaKey) {
        // Ctrl+Z - Undo, Ctrl+Shift+Z - Redo
        if (e.key === 'z' || e.key === 'Z') {
          e.preventDefault()
          if (undoRedoTimer) return // debounce active
          undoRedoTimer = setTimeout(() => {
            undoRedoTimer = null
          }, UNDO_REDO_DEBOUNCE_MS)
          if (e.shiftKey) {
            if (canRedo) {
              redo()
              toast.info('Redone', { duration: 1000 })
              setAnnouncement('Redone action')
              setTimeout(() => setAnnouncement(''), 1000)
              // Return focus to canvas
              canvas.getElement()?.focus()
            }
          } else {
            if (canUndo) {
              undo()
              toast.info('Undone', { duration: 1000 })
              setAnnouncement('Undone last action')
              setTimeout(() => setAnnouncement(''), 1000)
              // Return focus to canvas
              canvas.getElement()?.focus()
            }
          }
          return
        }

        // Ctrl+Y - Redo (Windows standard)
        if (e.key === 'y' && !e.shiftKey) {
          e.preventDefault()
          if (undoRedoTimer) return // debounce active
          undoRedoTimer = setTimeout(() => {
            undoRedoTimer = null
          }, UNDO_REDO_DEBOUNCE_MS)
          if (canRedo) {
            redo()
            toast.info('Redone', { duration: 1000 })
            setAnnouncement('Redone action')
            setTimeout(() => setAnnouncement(''), 1000)
            // Return focus to canvas
            canvas.getElement()?.focus()
          }
          return
        }

        // Ctrl+D - Duplicate
        if (e.key === 'd' && activeId) {
          e.preventDefault()
          duplicateObject(activeId)
          return
        }

        // Ctrl+A - Select all
        if (e.key === 'a') {
          e.preventDefault()
          canvas.discardActiveObject()
          const objects = canvas.getObjects()
          if (objects.length > 0) {
            const selection = new ActiveSelection(objects, { canvas })
            canvas.setActiveObject(selection)
            canvas.renderAll()
          }
          return
        }

        // Ctrl+] / Ctrl+[ - Bring forward / Send backward
        if (e.key === ']' && activeId) {
          e.preventDefault()
          if (e.shiftKey) {
            bringToFront(activeId)
          } else {
            bringForward(activeId)
          }
          return
        }

        if (e.key === '[' && activeId) {
          e.preventDefault()
          if (e.shiftKey) {
            sendToBack(activeId)
          } else {
            sendBackward(activeId)
          }
          return
        }
      }

      // Escape - Deselect
      if (e.key === 'Escape') {
        canvas.discardActiveObject()
        canvas.renderAll()
        setSelectedObjectId(null)
        return
      }

      // Arrow keys - Nudge
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && activeObject) {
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
            newTop = currentTop - nudge
            break
          case 'ArrowDown':
            newTop = currentTop + nudge
            break
          case 'ArrowLeft':
            newLeft = currentLeft - nudge
            break
          case 'ArrowRight':
            newLeft = currentLeft + nudge
            break
        }

        // Apply tentative position to check bounds
        activeObject.set({ left: newLeft, top: newTop })
        activeObject.setCoords()

        // Get corner points in canvas coordinates
        const coords = activeObject.getCoords()
        const xs = coords.map((p) => p.x)
        const ys = coords.map((p) => p.y)
        const minX = Math.min(...xs)
        const maxX = Math.max(...xs)
        const minY = Math.min(...ys)
        const maxY = Math.max(...ys)

        // Adjust if out of bounds
        let dx = 0
        let dy = 0

        if (minX < 0) dx = -minX
        else if (maxX > templateWidth) dx = templateWidth - maxX

        if (minY < 0) dy = -minY
        else if (maxY > templateHeight) dy = templateHeight - maxY

        if (dx !== 0 || dy !== 0) {
          activeObject.set({
            left: newLeft + dx,
            top: newTop + dy,
          })
        }

        canvas.renderAll()
        setHasUnsavedChanges(true)
        captureHistory('Nudge')
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      if (undoRedoTimer) clearTimeout(undoRedoTimer)
    }
  }, [
    canvas,
    selectedObjectId,
    deleteObject,
    duplicateObject,
    bringForward,
    sendBackward,
    bringToFront,
    sendToBack,
    setSelectedObjectId,
    setHasUnsavedChanges,
    undo,
    redo,
    canUndo,
    canRedo,
    captureHistory,
  ])

  // Zoom with scroll
  useEffect(() => {
    if (!containerRef.current) return

    const container = containerRef.current

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -10 : 10
        setZoom((prev: number) => Math.min(400, Math.max(10, prev + delta)))
      }
    }

    container.addEventListener('wheel', handleWheel, { passive: false })
    return () => container.removeEventListener('wheel', handleWheel)
  }, [setZoom])

  // Calculate current zoom for overlay positioning
  const currentZoom = canvas?.getZoom() || 1

  // Compute sub-element highlight when a child inside a group is selected
  const [subElementHighlight, setSubElementHighlight] = useState<{
    cx: number
    cy: number
    width: number
    height: number
    angle: number
  } | null>(null)

  useEffect(() => {
    const computeHighlight = () => {
      if (!canvas || !selectedObjectId) {
        setSubElementHighlight(null)
        return
      }
      const z = canvas.getZoom()
      for (const obj of canvas.getObjects()) {
        if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
          const child = (obj as any)._objects.find((c: any) => c.name === selectedObjectId)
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
    // Update highlight when objects move/scale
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
  }, [canvas, selectedObjectId])

  // Compute constraint overlay data for each canvas object
  const constraintOverlays = useMemo(() => {
    if (!showConstraints || !canvas) return []

    const zoom = canvas.getZoom()

    return canvas
      .getObjects()
      .map((obj) => {
        const id = (obj as any).name as string | undefined
        if (!id) return null

        const config = getElementConfig(id)

        // Count active constraints
        let constraintCount = 0
        if (config?.constraints) {
          const c = config.constraints
          if (c.maxCharacters) constraintCount++
          if (c.minFontSize || c.maxFontSize) constraintCount++
          if (c.allowedColors?.length) constraintCount++
          if (c.allowedFonts?.length) constraintCount++
          if (c.minWidth || c.maxWidth) constraintCount++
          if (c.minHeight || c.maxHeight) constraintCount++
        }

        // Use actual object geometry (not axis-aligned bounding rect)
        const left = (obj.left ?? 0) * zoom
        const top = (obj.top ?? 0) * zoom
        const w = (obj.width ?? 0) * (obj.scaleX ?? 1) * zoom
        const h = (obj.height ?? 0) * (obj.scaleY ?? 1) * zoom
        const angle = obj.angle ?? 0

        return {
          id,
          left,
          top,
          width: w,
          height: h,
          angle,
          type: config?.type || ('unconfigured' as const),
          constraintCount,
          lockReason: config?.lockReason,
          permissionCount: config?.permissions?.length || 0,
        }
      })
      .filter(Boolean) as Array<{
      id: string
      left: number
      top: number
      width: number
      height: number
      angle: number
      type: 'editable' | 'locked' | 'unconfigured'
      constraintCount: number
      lockReason?: string
      permissionCount: number
    }>
  }, [showConstraints, canvas, objects, getElementConfig])

  return (
    <>
      {/* Screen reader announcements */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      {/* m-auto (not justify/items-center) keeps an overflowing canvas fully scrollable */}
      <div ref={containerRef} className="flex h-full w-full overflow-auto p-8">
        <div className="relative m-auto shrink-0">
          {/* Loading overlay during history restore */}
          {isRestoringHistory && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/10">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-violet-500 border-t-transparent" />
            </div>
          )}

          <div
            className="shadow-lg"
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
          </div>

          {/* SVG Overlay for alignment guides */}
          {canvas && (
            <svg
              className="pointer-events-none absolute left-0 top-0"
              style={{
                width: (template.format?.width || 800) * currentZoom,
                height: (template.format?.height || 600) * currentZoom,
              }}
            >
              {/* Smart alignment guides - solid for hard snap, dashed for preview */}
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

          {/* SVG Overlay for sub-element selection highlight */}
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

          {/* SVG Overlay for constraint indicators */}
          {showConstraints && canvas && constraintOverlays.length > 0 && (
            <svg
              className="pointer-events-none absolute left-0 top-0"
              style={{
                width: (template.format?.width || 800) * currentZoom,
                height: (template.format?.height || 600) * currentZoom,
              }}
            >
              {constraintOverlays.map((overlay) => {
                const borderColor =
                  overlay.type === 'locked'
                    ? '#ef4444'
                    : overlay.type === 'editable'
                      ? '#22c55e'
                      : '#a1a1aa'
                const bgColor =
                  overlay.type === 'locked'
                    ? 'rgba(239,68,68,0.9)'
                    : overlay.type === 'editable'
                      ? 'rgba(34,197,94,0.9)'
                      : 'rgba(161,161,170,0.9)'

                const badgeText =
                  overlay.type === 'locked'
                    ? 'Locked'
                    : overlay.type === 'editable'
                      ? 'Editable'
                      : 'Locked (default)'
                const badgeLabel =
                  overlay.constraintCount > 0
                    ? `${badgeText} · ${overlay.constraintCount}`
                    : badgeText

                // Approximate badge width from text length
                const badgeW = badgeLabel.length * 6 + 14

                return (
                  <g
                    key={`constraint-${overlay.id}`}
                    transform={`rotate(${overlay.angle}, ${overlay.left}, ${overlay.top})`}
                  >
                    {/* Border outline */}
                    <rect
                      x={overlay.left + 0.5}
                      y={overlay.top + 0.5}
                      width={Math.max(overlay.width - 1, 0)}
                      height={Math.max(overlay.height - 1, 0)}
                      fill="none"
                      stroke={borderColor}
                      strokeWidth={2}
                      strokeDasharray={overlay.type === 'locked' ? '6,3' : 'none'}
                      rx={2}
                    />

                    {/* Type badge (inside top-left) */}
                    <rect
                      x={overlay.left + 3}
                      y={overlay.top + 3}
                      width={badgeW}
                      height={16}
                      rx={3}
                      fill={bgColor}
                    />
                    <text
                      x={overlay.left + 10}
                      y={overlay.top + 14.5}
                      fontSize={9.5}
                      fontFamily="Inter, system-ui, sans-serif"
                      fontWeight={600}
                      fill="white"
                      letterSpacing={0.3}
                    >
                      {badgeLabel}
                    </text>
                  </g>
                )
              })}
            </svg>
          )}
        </div>
      </div>
    </>
  )
}
