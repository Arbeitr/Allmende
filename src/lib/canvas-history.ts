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
  onChange?: () => void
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
  private pendingCapture: (() => void) | null = null
  private isDragging = false
  private onChange?: () => void

  constructor(options: HistoryManagerOptions = {}) {
    this.maxStates = options.maxStates ?? 50
    this.captureDelay = options.captureDelay ?? 500
    this.onChange = options.onChange
  }

  setOnChange(onChange: (() => void) | undefined) {
    this.onChange = onChange
  }

  /**
   * Commit a pending debounced capture immediately (no-op if none pending)
   */
  flushPending() {
    if (this.captureTimer) {
      clearTimeout(this.captureTimer)
      this.captureTimer = null
    }
    const pending = this.pendingCapture
    this.pendingCapture = null
    pending?.()
  }

  /**
   * Initialize with current canvas state
   */
  init(canvasData: any, elementConfigs: Record<string, any>) {
    if (this.captureTimer) clearTimeout(this.captureTimer)
    this.captureTimer = null
    this.pendingCapture = null
    this.present = {
      canvasData: structuredClone(canvasData),
      elementConfigs: structuredClone(elementConfigs),
      timestamp: Date.now(),
    }
    this.past = []
    this.future = []
    this.onChange?.()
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
    // A newer snapshot supersedes any pending one
    if (this.captureTimer) {
      clearTimeout(this.captureTimer)
      this.captureTimer = null
    }
    this.pendingCapture = null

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
      this.onChange?.()
    }

    // Immediate capture for discrete actions (add/remove)
    if (immediate) {
      doCapture()
    } else {
      // Debounced capture for continuous actions (property inputs, sliders)
      this.pendingCapture = doCapture
      this.captureTimer = setTimeout(() => {
        this.captureTimer = null
        this.pendingCapture = null
        doCapture()
      }, this.captureDelay)
    }
  }

  /**
   * Undo last action
   * @returns State to restore, or null if can't undo
   */
  undo(): HistoryState | null {
    this.flushPending()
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
    this.flushPending()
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
    return this.past.length > 0 || (this.pendingCapture !== null && this.present !== null)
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
    this.pendingCapture = null
  }

  /**
   * Cleanup resources
   */
  dispose() {
    this.clear()
  }
}
