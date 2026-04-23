import { useRef, useCallback, useState, useEffect } from 'react'
import type React from 'react'
import type { Canvas as FabricCanvas } from 'fabric'
import { CanvasHistoryManager } from '../canvas-history'

export interface UseCanvasHistoryOptions {
  maxStates?: number
  captureDelay?: number
}

export interface UseCanvasHistoryReturn {
  undo: () => void
  redo: () => void
  canUndo: boolean
  canRedo: boolean
  captureHistory: (operationName?: string, immediate?: boolean) => void
  initHistory: (canvasData: any, elementConfigs: Record<string, any>) => void
  startDrag: () => void
  endDrag: () => void
  currentOperation?: string
  isRestoring: boolean // Flag to check if we're in the middle of undo/redo
  isRestoringRef: React.MutableRefObject<boolean> // Synchronous guard for event handlers
}

/**
 * Custom hook for managing canvas undo/redo history
 */
export function useCanvasHistory(
  canvas: FabricCanvas | null,
  elementConfigs: Record<string, any>,
  setElementConfigs: (configs: Record<string, any>) => void,
  refreshObjects: () => void,
  options: UseCanvasHistoryOptions = {},
): UseCanvasHistoryReturn {
  const managerRef = useRef<CanvasHistoryManager | null>(null)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [currentOperation, setCurrentOperation] = useState<string | undefined>()
  const [isRestoring, setIsRestoring] = useState(false)
  // Synchronous guard — prevents race conditions from rapid undo/redo calls
  const isRestoringRef = useRef(false)
  const initCalledRef = useRef(false)

  // Initialize history manager
  useEffect(() => {
    if (!managerRef.current) {
      managerRef.current = new CanvasHistoryManager(options)
    }
    return () => {
      managerRef.current?.dispose()
      managerRef.current = null
    }
  }, [options.maxStates, options.captureDelay])

  // Update can undo/redo flags
  const updateFlags = useCallback(() => {
    if (managerRef.current) {
      setCanUndo(managerRef.current.canUndo())
      setCanRedo(managerRef.current.canRedo())
      setCurrentOperation(managerRef.current.getCurrentOperation())
    }
  }, [])

  // Initialize history with current state (guarded against duplicate calls)
  const initHistory = useCallback(
    (canvasData: any, configs: Record<string, any>) => {
      if (initCalledRef.current) return
      initCalledRef.current = true
      managerRef.current?.init(canvasData, configs)
      updateFlags()
    },
    [updateFlags],
  )

  // Capture current canvas state
  const captureHistory = useCallback(
    (operationName?: string, immediate = false) => {
      if (!canvas || !managerRef.current || isRestoringRef.current) return

      const canvasData = canvas.toObject(['name'])
      managerRef.current.capture(canvasData, elementConfigs, operationName, immediate)
      updateFlags()
    },
    [canvas, elementConfigs, updateFlags],
  )

  // Mark drag operations for smart batching
  const startDrag = useCallback(() => {
    managerRef.current?.startDrag()
  }, [])

  const endDrag = useCallback(() => {
    managerRef.current?.endDrag()
  }, [])

  // Undo action
  const undo = useCallback(async () => {
    if (!canvas || !managerRef.current || isRestoringRef.current) return

    const state = managerRef.current.undo()
    if (!state) return

    isRestoringRef.current = true
    setIsRestoring(true)
    try {
      await canvas.loadFromJSON(state.canvasData)
      canvas.renderAll()
      setElementConfigs(state.elementConfigs)
      refreshObjects()
      updateFlags()
    } catch (error) {
      console.error('Failed to restore canvas from history:', error)
      // Undo the pointer move so the state isn't lost
      managerRef.current.redo()
      updateFlags()
    } finally {
      isRestoringRef.current = false
      setIsRestoring(false)
    }
  }, [canvas, setElementConfigs, refreshObjects, updateFlags])

  // Redo action
  const redo = useCallback(async () => {
    if (!canvas || !managerRef.current || isRestoringRef.current) return

    const state = managerRef.current.redo()
    if (!state) return

    isRestoringRef.current = true
    setIsRestoring(true)
    try {
      await canvas.loadFromJSON(state.canvasData)
      canvas.renderAll()
      setElementConfigs(state.elementConfigs)
      refreshObjects()
      updateFlags()
    } catch (error) {
      console.error('Failed to restore canvas from history:', error)
      // Undo the pointer move so the state isn't lost
      managerRef.current.undo()
      updateFlags()
    } finally {
      isRestoringRef.current = false
      setIsRestoring(false)
    }
  }, [canvas, setElementConfigs, refreshObjects, updateFlags])

  return {
    undo,
    redo,
    canUndo,
    canRedo,
    captureHistory,
    initHistory,
    startDrag,
    endDrag,
    currentOperation,
    isRestoring,
    isRestoringRef,
  }
}
