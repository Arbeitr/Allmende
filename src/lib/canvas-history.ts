import type { Canvas as FabricCanvas } from 'fabric'

export interface HistoryState {
  canvasData: any
  elementConfigs: Record<string, any>
  timestamp: number
  operationName?: string
}

export interface HistoryManagerOptions {
  maxStates?: number
  captureDelay?: number
}

/**
 * Manages undo/redo history for Fabric.js canvas with smart batching
 * Uses full snapshot strategy optimized for <20KB canvas JSON
 */
export class CanvasHistoryManager {
  private past: HistoryState[] = []
  private present: HistoryState | null = null
  private future: HistoryState[] = []
  private maxStates: number
  private captureDelay: number
  private captureTimer: NodeJS.Timeout | null = null
  private isDragging = false

  constructor(options: HistoryManagerOptions = {}) {
    this.maxStates = options.maxStates ?? 50
    this.captureDelay = options.captureDelay ?? 500
  }

  /**
   * Initialize with current canvas state
   */
  init(canvasData: any, elementConfigs: Record<string, any>) {
    this.present = {
      canvasData: structuredClone(canvasData),
      elementConfigs: structuredClone(elementConfigs),
      timestamp: Date.now(),
    }
    this.past = []
    this.future = []
  }

  /**
   * Mark start of drag operation to enable smart batching
   */
  startDrag() {
    this.isDragging = true
  }

  /**
   * Mark end of drag operation
   */
  endDrag() {
    this.isDragging = false
  }

  /**
   * Capture current state with smart batching
   * - Debounces during drag operations (groups rapid changes)
   * - Captures immediately for discrete actions
   */
  capture(
    canvasData: any,
    elementConfigs: Record<string, any>,
    operationName?: string,
    immediate = false,
  ) {
    // Clear any pending capture
    if (this.captureTimer) {
      clearTimeout(this.captureTimer)
      this.captureTimer = null
    }

    const doCapture = () => {
      if (this.present) {
        this.past.push(this.present)
        // Maintain max history limit (FIFO)
        if (this.past.length > this.maxStates) {
          this.past.shift()
        }
      }

      this.present = {
        canvasData: structuredClone(canvasData),
        elementConfigs: structuredClone(elementConfigs),
        timestamp: Date.now(),
        operationName,
      }

      // Clear future (can't redo after new action)
      this.future = []
    }

    // Immediate capture for discrete actions (add/remove)
    if (immediate) {
      doCapture()
    } else {
      // Debounced capture for continuous actions (drag/modify)
      this.captureTimer = setTimeout(() => {
        doCapture()
        this.captureTimer = null
      }, this.captureDelay)
    }
  }

  /**
   * Undo last action
   * @returns State to restore, or null if can't undo
   */
  undo(): HistoryState | null {
    if (this.past.length === 0 || !this.present) {
      return null
    }

    // Move present to future
    this.future.push(this.present)

    // Move last past to present
    const previousState = this.past.pop()!
    this.present = previousState

    return this.present
  }

  /**
   * Redo last undone action
   * @returns State to restore, or null if can't redo
   */
  redo(): HistoryState | null {
    if (this.future.length === 0) {
      return null
    }

    // Move present to past
    if (this.present) {
      this.past.push(this.present)
    }

    // Move first future to present
    const nextState = this.future.pop()!
    this.present = nextState

    return this.present
  }

  /**
   * Check if undo is available
   */
  canUndo(): boolean {
    return this.past.length > 0
  }

  /**
   * Check if redo is available
   */
  canRedo(): boolean {
    return this.future.length > 0
  }

  /**
   * Get current operation name (for UI display)
   */
  getCurrentOperation(): string | undefined {
    return this.present?.operationName
  }

  /**
   * Get history statistics (for monitoring)
   */
  getStats() {
    return {
      pastStates: this.past.length,
      futureStates: this.future.length,
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      currentOperation: this.getCurrentOperation(),
    }
  }

  /**
   * Clear all history
   */
  clear() {
    this.past = []
    this.present = null
    this.future = []
    if (this.captureTimer) {
      clearTimeout(this.captureTimer)
      this.captureTimer = null
    }
  }

  /**
   * Cleanup resources
   */
  dispose() {
    this.clear()
  }
}
