import type { Canvas as FabricCanvas, Object as FabricObject } from 'fabric'
import { SpatialIndex } from './spatial-index'
import { GuideDetector } from './guide-detector'
import { SnapCalculator } from './snap-calculator'
import { AnimationManager } from './animation-manager'
import { AccessibilityManager } from './accessibility'
import type { AlignmentGuide, SnapResult, SnapConfig, SVGLineData } from './types'
import { DEBUG } from './constants'

// Re-export types and constants
export * from './types'
export * from './constants'
export { DEBUG } from './constants'

/**
 * Main snapping system manager that coordinates all sub-systems
 */
export class SnapManager {
  private spatialIndex: SpatialIndex
  private guideDetector: GuideDetector
  private snapCalculator: SnapCalculator
  private animationManager: AnimationManager
  private accessibilityManager: AccessibilityManager

  private canvas: FabricCanvas | null
  private config: SnapConfig
  private activeGuides: AlignmentGuide[] = []
  private isDragging = false
  private disposed = false

  constructor(canvas: FabricCanvas, config: SnapConfig) {
    this.canvas = canvas
    this.config = {
      enabled: config.enabled ?? true,
      previewDistance: config.previewDistance > 0 ? config.previewDistance : 16,
      magneticDistance: config.magneticDistance,
      snapToObjects: config.snapToObjects ?? true,
      snapToCanvas: config.snapToCanvas ?? true,
      debug: config.debug,
    }

    const { width: canvasWidth, height: canvasHeight } = this.getSceneSize(canvas)

    this.spatialIndex = new SpatialIndex(canvasWidth, canvasHeight)
    this.guideDetector = new GuideDetector()
    this.snapCalculator = new SnapCalculator(this.config)
    this.animationManager = new AnimationManager()
    this.accessibilityManager = new AccessibilityManager()

    // Enable debug mode if configured
    if (this.config.debug) {
      DEBUG.setEnabled(true)
      DEBUG.log('manager', 'SnapManager initialized', {
        canvasSize: `${canvasWidth}x${canvasHeight}`,
        config: this.config,
      })
    }
  }

  /** Check if the manager and canvas are in a usable state */
  private isValid(): boolean {
    return !this.disposed && this.canvas !== null
  }

  /**
   * Canvas size in scene (template) units. The canvas element is resized to the
   * on-screen zoom, so getWidth()/getHeight() alone would be in screen pixels.
   */
  private getSceneSize(canvas: FabricCanvas): { width: number; height: number } {
    const zoom = canvas.getZoom() || 1
    return {
      width: Math.max(canvas.getWidth() / zoom, 1),
      height: Math.max(canvas.getHeight() / zoom, 1),
    }
  }

  /**
   * Rebuild the spatial index with current canvas objects
   */
  rebuildIndex(): void {
    if (!this.isValid()) return
    DEBUG.time('rebuildIndex')
    // Locked (non-selectable) objects are still valid alignment targets
    const objects = this.canvas!.getObjects().filter((obj) => obj.visible !== false)
    const { width, height } = this.getSceneSize(this.canvas!)
    this.spatialIndex.rebuild(objects, width, height)
    DEBUG.log('spatial', `Rebuilt index with ${objects.length} objects`)
    DEBUG.timeEnd('rebuildIndex')
  }

  /**
   * Mark the start of a drag operation
   */
  startDrag(): void {
    this.isDragging = true
    this.accessibilityManager.startDrag()
    DEBUG.log('manager', '🎯 Drag started')
  }

  /**
   * Mark the end of a drag operation
   */
  endDrag(): void {
    this.isDragging = false
    this.accessibilityManager.endDrag()
    DEBUG.log('manager', '✅ Drag ended')
  }

  /**
   * Detect alignment guides for a moving object
   */
  detectGuides(movingObj: FabricObject, zoomLevel: number = 1): AlignmentGuide[] {
    if (!this.isValid()) return []
    DEBUG.time('detectGuides')
    const guides: AlignmentGuide[] = []
    const { width: sceneWidth, height: sceneHeight } = this.getSceneSize(this.canvas!)

    // Detect canvas guides if enabled
    if (this.config.snapToCanvas) {
      const canvasGuides = this.guideDetector.detectCanvasGuides(
        movingObj,
        sceneWidth,
        sceneHeight,
        this.config.previewDistance,
        zoomLevel,
        this.config.magneticDistance,
      )
      guides.push(...canvasGuides)
      DEBUG.log('detect', `Canvas guides: ${canvasGuides.length}`, canvasGuides)
    }

    // Detect object guides if enabled
    if (this.config.snapToObjects) {
      // Alignment is axis-based, so any object on the canvas is a candidate; members of a
      // moving multi-selection move with it and must not act as targets.
      const movingMembers = new Set<FabricObject>(
        'getObjects' in movingObj && typeof (movingObj as any).getObjects === 'function'
          ? (movingObj as any).getObjects()
          : [],
      )
      const nearbyObjects = this.spatialIndex
        .queryNearby(movingObj, Math.hypot(sceneWidth, sceneHeight))
        .filter((target) => !movingMembers.has(target))

      const edgeGuides = this.guideDetector.detectEdgeAlignment(
        movingObj,
        nearbyObjects,
        this.config.previewDistance,
        zoomLevel,
        this.config.magneticDistance,
      )
      guides.push(...edgeGuides)

      const spacingGuides = this.guideDetector.detectSmartSpacing(
        movingObj,
        nearbyObjects,
        this.config.previewDistance,
      )
      guides.push(...spacingGuides)
    }

    // Filter and prioritize
    this.activeGuides = this.guideDetector.filterAndPrioritize(guides)
    DEBUG.log('detect', `Final: ${this.activeGuides.length}/${guides.length} guides`)
    DEBUG.timeEnd('detectGuides')
    return this.activeGuides
  }

  /**
   * Apply snapping to an object based on detected guides
   */
  applySnap(obj: FabricObject, guides: AlignmentGuide[], zoomLevel: number = 1): SnapResult | null {
    if (!this.isValid()) return null
    DEBUG.time('applySnap')
    const result = this.snapCalculator.calculateSnapPosition(obj, guides, zoomLevel)

    if (result) {
      const delta = {
        x: Math.round((result.position.left! - obj.left!) * 10) / 10,
        y: Math.round((result.position.top! - obj.top!) * 10) / 10,
      }
      DEBUG.log(
        'snap',
        `${result.isSignificant ? '⚡ SIGNIFICANT' : '→ subtle'} snap (${delta.x}, ${delta.y})`,
      )
    }

    if (result && result.isSignificant && result.appliedGuides.length > 0) {
      // Announce significant snaps to screen readers
      const highestPriorityGuide = result.appliedGuides.reduce((best, guide) =>
        guide.priority < best.priority ? guide : best,
      )
      this.accessibilityManager.announceSnap(highestPriorityGuide)
    }

    DEBUG.timeEnd('applySnap')
    return result
  }

  /**
   * Render guides and return SVG line data
   */
  renderGuides(guides: AlignmentGuide[]): SVGLineData[] {
    return this.animationManager.updateGuides(guides)
  }

  /**
   * Clear all guides
   */
  clearGuides(): SVGLineData[] {
    this.activeGuides = []
    return this.animationManager.clearGuides()
  }

  /**
   * Get current guide lines for rendering
   */
  getGuideLines(): SVGLineData[] {
    return this.animationManager.updateGuides(this.activeGuides)
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SnapConfig>): void {
    this.config = { ...this.config, ...config }
    this.snapCalculator.updateConfig(config)
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    this.disposed = true
    this.canvas = null
    this.activeGuides = []
    this.accessibilityManager.dispose()
    this.spatialIndex.clear()
  }
}
