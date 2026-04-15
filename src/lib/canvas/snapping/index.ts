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
      snapToObjects: config.snapToObjects ?? true,
      snapToCanvas: config.snapToCanvas ?? true,
      snapToGrid: config.snapToGrid ?? false,
      debug: config.debug,
    }

    const canvasWidth = canvas.getWidth() || 1
    const canvasHeight = canvas.getHeight() || 1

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
   * Rebuild the spatial index with current canvas objects
   */
  rebuildIndex(): void {
    if (!this.isValid()) return
    DEBUG.time('rebuildIndex')
    const objects = this.canvas!.getObjects().filter((obj) => {
      // Exclude selection boxes, guides, and other non-content objects
      return obj.selectable !== false && obj.evented !== false
    })
    this.spatialIndex.rebuild(objects)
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

    // Detect canvas guides if enabled
    if (this.config.snapToCanvas) {
      const canvasGuides = this.guideDetector.detectCanvasGuides(
        movingObj,
        this.canvas!.getWidth(),
        this.canvas!.getHeight(),
        this.config.previewDistance,
        zoomLevel,
      )
      guides.push(...canvasGuides)
      DEBUG.log('detect', `Canvas guides: ${canvasGuides.length}`, canvasGuides)
    }

    // Detect object guides if enabled
    if (this.config.snapToObjects) {
      const nearbyObjects = this.spatialIndex.queryNearby(movingObj, 200)
      
      const edgeGuides = this.guideDetector.detectEdgeAlignment(
        movingObj,
        nearbyObjects,
        this.config.previewDistance,
        zoomLevel,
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
      DEBUG.log('snap', `${result.isSignificant ? '⚡ SIGNIFICANT' : '→ subtle'} snap (${delta.x}, ${delta.y})`)
    }
    
    if (result && result.isSignificant && result.appliedGuides.length > 0) {
      // Announce significant snaps to screen readers
      const highestPriorityGuide = result.appliedGuides.reduce((best, guide) => 
        guide.priority < best.priority ? guide : best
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
