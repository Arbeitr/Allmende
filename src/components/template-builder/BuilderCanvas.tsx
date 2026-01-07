'use client'

import { useEffect, useRef, useCallback } from 'react'
import { Canvas, FabricObject } from 'fabric'
import { useBuilder } from './BuilderContext'
import type { Template, ColorPalette, TypographySpec } from '@/payload-types'

interface BuilderCanvasProps {
  template: Template
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
}

export function BuilderCanvas({ template, colorPalettes, typographySpecs }: BuilderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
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
  } = useBuilder()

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
    
    fabricCanvas.on('object:moving', (e) => {
      const obj = e.target
      if (!obj) return

      // Update coordinates to get accurate corner positions
      obj.setCoords()
      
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

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-auto p-8"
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
  )
}
