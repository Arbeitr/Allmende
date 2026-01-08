import type { Canvas as FabricCanvas, Object as FabricObject } from 'fabric'
import { SpatialIndex } from './spatial-index'
import { GuideDetector } from './guide-detector'
import { SnapCalculator } from './snap-calculator'
import { AnimationManager } from './animation-manager'
import { AccessibilityManager } from './accessibility'
import type { AlignmentGuide, SnapResult, SnapConfig, SVGLineData } from './types'

// Re-export types and constants
export * from './types'
export * from './constants'

/**
 * Main snapping system manager that coordinates all sub-systems
 */
export class SnapManager {
  private spatialIndex: SpatialIndex
  private guideDetector: GuideDetector
  private snapCalculator: SnapCalculator
  private animationManager: AnimationManager
  private accessibilityManager: AccessibilityManager

  private canvas: FabricCanvas
  private config: SnapConfig
  private activeGuides: AlignmentGuide[] = []
  private isDragging = false

  constructor(canvas: FabricCanvas, config: SnapConfig) {
    this.canvas = canvas
    this.config = config

    const canvasWidth = canvas.getWidth()
    const canvasHeight = canvas.getHeight()

    this.spatialIndex = new SpatialIndex(canvasWidth, canvasHeight)
    this.guideDetector = new GuideDetector()
    this.snapCalculator = new SnapCalculator(config)
    this.animationManager = new AnimationManager()
    this.accessibilityManager = new AccessibilityManager()
  }

  /**
   * Rebuild the spatial index with current canvas objects
   */
  rebuildIndex(): void {
    const objects = this.canvas.getObjects().filter((obj) => {
      // Exclude selection boxes, guides, and other non-content objects
      return obj.selectable !== false && obj.evented !== false
    })
    this.spatialIndex.rebuild(objects)
  }

  /**
   * Mark the start of a drag operation
   */
  startDrag(): void {
    this.isDragging = true
    this.accessibilityManager.startDrag()
  }

  /**
   * Mark the end of a drag operation
   */
  endDrag(): void {
    this.isDragging = false
    this.accessibilityManager.endDrag()
  }

  /**
   * Detect alignment guides for a moving object
   */
  detectGuides(movingObj: FabricObject): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []

    // Detect canvas guides if enabled
    if (this.config.snapToCanvas) {
      const canvasGuides = this.guideDetector.detectCanvasGuides(
        movingObj,
        this.canvas.getWidth(),
        this.canvas.getHeight(),
        this.config.previewDistance,
      )
      guides.push(...canvasGuides)
    }

    // Detect object guides if enabled
    if (this.config.snapToObjects) {
      const nearbyObjects = this.spatialIndex.queryNearby(movingObj, 200)
      
      const edgeGuides = this.guideDetector.detectEdgeAlignment(
        movingObj,
        nearbyObjects,
        this.config.previewDistance,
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
    return this.activeGuides
  }

  /**
   * Apply snapping to an object based on detected guides
   */
  applySnap(obj: FabricObject, guides: AlignmentGuide[]): SnapResult | null {
    const result = this.snapCalculator.calculateSnapPosition(obj, guides)
    
    if (result && result.isSignificant && result.appliedGuides.length > 0) {
      // Announce significant snaps to screen readers
      const highestPriorityGuide = result.appliedGuides.reduce((best, guide) => 
        guide.priority < best.priority ? guide : best
      )
      this.accessibilityManager.announceSnap(highestPriorityGuide)
    }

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
    this.accessibilityManager.dispose()
    this.spatialIndex.clear()
  }
}
