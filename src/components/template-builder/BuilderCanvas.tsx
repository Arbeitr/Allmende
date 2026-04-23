'use client'

import { useEffect, useRef, useCallback, useState, useMemo } from 'react'
import { Canvas, FabricObject, Pattern } from 'fabric'
import { useBuilder } from './BuilderContext'
import { throttle, getDeviceMemory, debounce } from '@/lib/utils'
import { SnapManager } from '@/lib/canvas/snapping'
import type { SVGLineData } from '@/lib/canvas/snapping'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'
import { toast } from 'sonner'
import { Toaster } from 'sonner'

interface BuilderCanvasProps {
  template: Template
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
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
    gridEnabled,
    gridSpacing,
    snapEnabled,
    snapThreshold,
    showConstraints,
    getElementConfig,
    objects,
  } = useBuilder()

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

    // Load existing canvas data
    if (template.canvasData && fabricCanvas.getContext()) {
      fabricCanvas
        .loadFromJSON(template.canvasData as object)
        .then(() => {
          if (disposed || !fabricCanvas.getContext()) return

          // Sync background color from loaded canvas data
          const loadedBg = fabricCanvas.backgroundColor
          syncBackgroundColor(typeof loadedBg === 'string' && loadedBg !== '' ? loadedBg : null)

          // Render the canvas first
          fabricCanvas.renderAll()

          // IMPORTANT: Refresh objects AFTER canvas is fully loaded
          // Schedule for next tick to ensure canvas state is fully updated
          requestAnimationFrame(() => {
            if (!disposed) refreshObjects()
          })
        })
        .catch((err) => {
          if (disposed) return
          console.error('Failed to load canvas data:', err)
          toast.error('Failed to load template content. Your canvas may be empty.', {
            duration: 8000,
          })
          // Still try to refresh objects even on error
          refreshObjects()
        })
    } else {
      // No existing data, set default white background
      fabricCanvas.backgroundColor = '#ffffff'
      syncBackgroundColor('#ffffff')
      fabricCanvas.renderAll()
      // Refresh objects for empty canvas
      requestAnimationFrame(() => {
        refreshObjects()
      })
    }

    // Check for local draft
    const localDraft = localStorage.getItem(`template-builder-${template.id}`)
    if (localDraft) {
      try {
        const { canvasJSON, savedAt } = JSON.parse(localDraft)
        const templateUpdatedAt = new Date(template.updatedAt).getTime()

        if (savedAt > templateUpdatedAt) {
          // Local draft is newer, prompt user (handled in parent)
          // For now, just load from template
        }
      } catch {
        // Invalid JSON, ignore
      }
    }

    // Selection events
    fabricCanvas.on('selection:created', (e) => {
      const selected = e.selected?.[0]
      if (selected) {
        setSelectedObjectId((selected as any).name || null)
      }
    })

    fabricCanvas.on('selection:updated', (e) => {
      const selected = e.selected?.[0]
      if (selected) {
        setSelectedObjectId((selected as any).name || null)
      }
    })

    fabricCanvas.on('selection:cleared', () => {
      setSelectedObjectId(null)
    })

    // Sub-target selection: when clicking a child inside an interactive group
    fabricCanvas.on('mouse:down', (e) => {
      if (e.subTargets && e.subTargets.length > 0) {
        const subTarget = e.subTargets[0]
        const name = (subTarget as any).name
        if (name) {
          setSelectedObjectId(name)
        }
      }
    })

    // Constrain objects within canvas bounds during movement
    const templateWidth = template.format?.width || 800
    const templateHeight = template.format?.height || 600

    // Initialize SnapManager with simplified binary snapping
    const manager = new SnapManager(fabricCanvas, {
      enabled: snapEnabled,
      previewDistance: 12, // Figma standard - show guides at 12px
      snapToObjects: snapEnabled,
      snapToCanvas: snapEnabled,
      snapToGrid: gridEnabled,
      debug: process.env.NODE_ENV === 'development',
    })
    setSnapManager(manager)
    manager.rebuildIndex()

    // Handle mouse down (start drag)
    fabricCanvas.on('mouse:down', () => {
      manager.startDrag()
    })

    fabricCanvas.on('object:moving', (e) => {
      const obj = e.target
      if (!obj) return

      // 1. Update coordinates to get accurate corner positions
      obj.setCoords()

      // Check for keyboard modifiers
      const isShiftPressed = e.e?.shiftKey
      const isCtrlPressed = e.e?.ctrlKey || e.e?.metaKey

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

      if (snapEnabled && !isShiftPressed) {
        // Temporarily set grid-only mode if Ctrl is held
        if (isCtrlPressed && gridEnabled) {
          manager.updateConfig({
            snapToObjects: false,
            snapToCanvas: false,
            snapToGrid: true,
          })
        }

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

        // Restore config if it was modified
        if (isCtrlPressed && gridEnabled) {
          manager.updateConfig({
            snapToObjects: snapEnabled,
            snapToCanvas: snapEnabled,
            snapToGrid: gridEnabled,
          })
        }
      } else {
        // Snapping disabled - clear guides
        setGuideLines([])
      }
    })

    // Clear guides, end drag, and capture history on mouse up
    fabricCanvas.on('mouse:up', () => {
      manager.endDrag()
      setGuideLines([])
      captureHistory('Drag completed', true)
    })

    // Object modification events
    fabricCanvas.on('object:modified', () => {
      setHasUnsavedChanges(true)
      refreshObjects()
      manager.clearGuides()
      setGuideLines([])
    })

    // Debounced rebuild for spatial index
    const debouncedRebuild = debounce(100, () => {
      manager.rebuildIndex()
    })

    fabricCanvas.on('object:added', () => {
      refreshObjects()
      debouncedRebuild()
    })

    fabricCanvas.on('object:removed', () => {
      refreshObjects()
      debouncedRebuild()
    })

    setCanvas(fabricCanvas)

    // Cleanup
    return () => {
      disposed = true
      // Explicitly remove event listeners before dispose
      fabricCanvas.off('mouse:down')
      fabricCanvas.off('mouse:up')
      fabricCanvas.off('object:moving')
      fabricCanvas.off('object:modified')
      fabricCanvas.off('object:added')
      fabricCanvas.off('object:removed')
      fabricCanvas.off('selection:created')
      fabricCanvas.off('selection:updated')
      fabricCanvas.off('selection:cleared')
      manager.dispose()
      fabricCanvas.dispose()
      setCanvas(null)
    }
  }, [template.id]) // Only reinitialize when template changes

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

      // Delete / Backspace - Delete selected
      if ((e.key === 'Delete' || e.key === 'Backspace') && activeId) {
        e.preventDefault()
        deleteObject(activeId)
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
            const selection = new (require('fabric').ActiveSelection)(objects, { canvas })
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

  // Create grid pattern for Fabric.js background
  const createGridPattern = useCallback((spacing: number, bgColor: string | null) => {
    const gridCanvas = document.createElement('canvas')
    const tileSize = spacing * 4 // 4x4 grid cells per tile for memoization
    gridCanvas.width = tileSize
    gridCanvas.height = tileSize

    const ctx = gridCanvas.getContext('2d')
    if (!ctx) return gridCanvas

    // Fill with user's background color (or transparent)
    if (bgColor) {
      ctx.fillStyle = bgColor
      ctx.fillRect(0, 0, tileSize, tileSize)
    } else {
      ctx.clearRect(0, 0, tileSize, tileSize)
    }

    ctx.strokeStyle = 'rgba(255, 0, 127, 0.15)' // Magenta grid with transparency
    ctx.lineWidth = 1

    // Draw vertical lines
    for (let x = 0; x <= tileSize; x += spacing) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, tileSize)
      ctx.stroke()
    }

    // Draw horizontal lines
    for (let y = 0; y <= tileSize; y += spacing) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(tileSize, y)
      ctx.stroke()
    }

    return gridCanvas
  }, [])

  // Memoize grid pattern
  const gridPattern = useMemo(() => {
    if (!gridEnabled || !canvas) return null
    return createGridPattern(gridSpacing, backgroundColor)
  }, [gridEnabled, gridSpacing, canvas, backgroundColor, createGridPattern])

  // Apply grid pattern to canvas background
  useEffect(() => {
    if (!canvas || !gridEnabled || !gridPattern) return

    // Create a Fabric.js Pattern from the HTML canvas
    const pattern = new Pattern({
      source: gridPattern,
      repeat: 'repeat',
    })

    canvas.backgroundColor = pattern
    canvas.renderAll()

    return () => {
      // Restore user's background color (or transparent if none set)
      canvas.backgroundColor = backgroundColor || ''
      canvas.renderAll()
    }
  }, [canvas, gridEnabled, gridPattern, backgroundColor])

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
      {/* Toast notifications */}
      <Toaster position="bottom-left" />

      {/* Screen reader announcements */}
      <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      <div
        ref={containerRef}
        className="flex h-full w-full items-center justify-center overflow-auto p-8"
      >
        <div className="relative">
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
                      : 'No config'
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
