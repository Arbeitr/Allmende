'use client'

import { useEffect, useRef, useCallback, useState, useMemo } from 'react'
import { Canvas, FabricObject } from 'fabric'
import { useBuilder } from './BuilderContext'
import { throttle, getDeviceMemory, debounce } from '@/lib/utils'
import { detectAlignmentGuides, snapToGrid, generateGridLines } from '@/lib/canvas-guides'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'

interface BuilderCanvasProps {
  template: Template
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
}

export function BuilderCanvas({ template, colorPalettes, typographySpecs }: BuilderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const renderScheduledRef = useRef(false)
  const [guideLines, setGuideLines] = useState<Array<{ x1: number; y1: number; x2: number; y2: number; color: string }>>([])
  
  // Throttle guide detection for performance
  const updateGuides = useMemo(
    () => throttle((fabricCanvas: any, obj: any) => {
      if (!fabricCanvas || !obj) return
      
      const allObjects = fabricCanvas.getObjects()
      const guides = detectAlignmentGuides(obj, allObjects)
      
      // Convert guides to SVG line format
      const lines = guides.map(guide => {
        if (guide.type === 'vertical') {
          return {
            x1: guide.position,
            y1: guide.start,
            x2: guide.position,
            y2: guide.end,
            color: 'rgba(139, 92, 246, 0.7)'
          }
        } else {
          return {
            x1: guide.start,
            y1: guide.position,
            x2: guide.end,
            y2: guide.position,
            color: 'rgba(139, 92, 246, 0.7)'
          }
        }
      })
      
      setGuideLines(lines)
    }, 16), // ~60fps
    []
  )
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
    gridEnabled,
    gridSpacing,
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

    // Store template dimensions on canvas for access from other components
    ;(fabricCanvas as any)._templateWidth = width
    ;(fabricCanvas as any)._templateHeight = height

    // Store canvas in context
    setCanvas(fabricCanvas)

    // Load existing canvas data
    if (template.canvasData && fabricCanvas.getContext()) {
      fabricCanvas.loadFromJSON(template.canvasData as object).then(() => {
        if (fabricCanvas.getContext()) {
          fabricCanvas.renderAll()
          // IMPORTANT: Refresh objects to populate layers panel
          refreshObjects()
          // Sync background color from loaded canvas data
          const loadedBg = fabricCanvas.backgroundColor
          syncBackgroundColor(
            typeof loadedBg === 'string' && loadedBg !== '' ? loadedBg : null
          )
        }
      }).catch((err) => {
        console.error('Failed to load canvas data:', err)
      })
    } else {
      // No existing data, set default white background
      fabricCanvas.backgroundColor = '#ffffff'
      syncBackgroundColor('#ffffff')
      // Refresh objects even for empty canvas
      refreshObjects()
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

    // Constrain objects within canvas bounds during movement
    const templateWidth = template.format?.width || 800
    const templateHeight = template.format?.height || 600
    
    // Throttled guide detection for performance
    const updateGuidesThrottled = throttle((obj: FabricObject) => {
      const allObjects = fabricCanvas.getObjects()
      const guides = detectAlignmentGuides(obj, allObjects)
      
      // Convert guides to SVG line format
      const lines = guides.map(guide => {
        if (guide.type === 'vertical') {
          return {
            x1: guide.position,
            y1: guide.start,
            x2: guide.position,
            y2: guide.end,
            color: 'rgba(139, 92, 246, 0.7)'
          }
        } else {
          return {
            x1: guide.start,
            y1: guide.position,
            x2: guide.end,
            y2: guide.position,
            color: 'rgba(139, 92, 246, 0.7)'
          }
        }
      })
      
      setGuideLines(lines)
    }, 16) // ~60fps
    
    fabricCanvas.on('object:moving', (e) => {
      const obj = e.target
      if (!obj) return

      // Update coordinates to get accurate corner positions
      obj.setCoords()
      
      // Smart guides detection with throttling
      updateGuidesThrottled(obj)
      
      // Get corner points in canvas coordinates (not screen pixels)
      const coords = obj.getCoords()
      
      // Find bounding box from corners
      const xs = coords.map(p => p.x)
      const ys = coords.map(p => p.y)
      const minX = Math.min(...xs)
      const maxX = Math.max(...xs)
      const minY = Math.min(...ys)
      const maxY = Math.max(...ys)
      
      // Calculate adjustment needed to keep within bounds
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
    })

    // Object modification events
    fabricCanvas.on('object:modified', () => {
      setHasUnsavedChanges(true)
      refreshObjects()
      // Clear guides when done moving
      setGuideLines([])
    })

    fabricCanvas.on('object:added', () => {
      refreshObjects()
    })

    fabricCanvas.on('object:removed', () => {
      refreshObjects()
    })

    setCanvas(fabricCanvas)

    // Cleanup
    return () => {
      fabricCanvas.dispose()
      setCanvas(null)
    }
  }, [template.id]) // Only reinitialize when template changes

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
          if (e.shiftKey) {
            redo()
          } else {
            undo()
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
        const xs = coords.map(p => p.x)
        const ys = coords.map(p => p.y)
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
    return () => document.removeEventListener('keydown', handleKeyDown)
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

  // Generate grid lines when grid is enabled
  const gridLines = useMemo(() => {
    if (!gridEnabled || !canvas) {
      return { vertical: [], horizontal: [] }
    }
    return generateGridLines(
      template.format?.width || 800,
      template.format?.height || 600,
      gridSpacing
    )
  }, [gridEnabled, canvas, template.format?.width, template.format?.height, gridSpacing])

  // Calculate current zoom for overlay positioning
  const currentZoom = canvas?.getZoom() || 1

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-auto p-8"
    >
      <div className="relative">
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
        
        {/* SVG Overlay for guides and grid */}
        {canvas && (
          <svg
            className="pointer-events-none absolute left-0 top-0"
            style={{
              width: (template.format?.width || 800) * currentZoom,
              height: (template.format?.height || 600) * currentZoom,
            }}
          >
            {/* Vertical grid lines */}
            {gridLines.vertical.map((x, i) => (
              <line
                key={`grid-v-${i}`}
                x1={x * currentZoom}
                y1={0}
                x2={x * currentZoom}
                y2={(template.format?.height || 600) * currentZoom}
                stroke="rgba(139, 92, 246, 0.2)"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
            ))}
            
            {/* Horizontal grid lines */}
            {gridLines.horizontal.map((y, i) => (
              <line
                key={`grid-h-${i}`}
                x1={0}
                y1={y * currentZoom}
                x2={(template.format?.width || 800) * currentZoom}
                y2={y * currentZoom}
                stroke="rgba(139, 92, 246, 0.2)"
                strokeWidth="1"
                strokeDasharray="2,2"
              />
            ))}
            
            {/* Smart alignment guides */}
            {guideLines.map((line, i) => (
              <line
                key={`guide-${i}`}
                x1={line.x1 * currentZoom}
                y1={line.y1 * currentZoom}
                x2={line.x2 * currentZoom}
                y2={line.y2 * currentZoom}
                stroke={line.color}
                strokeWidth="1.5"
              />
            ))}
          </svg>
        )}
      </div>
    </div>
  )
}
