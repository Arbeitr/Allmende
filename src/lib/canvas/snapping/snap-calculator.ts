import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide, SnapResult, SnapConfig } from './types'
import { SNAP_ZONES, SIGNIFICANT_SNAP_PRIORITIES, compareGuidePriority } from './constants'

/**
 * Calculates snap positions with smooth interpolation
 */
export class SnapCalculator {
  constructor(private config: SnapConfig) {}

  /**
   * Calculate snapped position for an object based on detected guides
   */
  calculateSnapPosition(obj: FabricObject, guides: AlignmentGuide[]): SnapResult | null {
    if (guides.length === 0) return null

    const bounds = obj.getBoundingRect()
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2

    // Filter guides within preview distance
    const activeGuides = guides.filter((g) => g.distance < SNAP_ZONES.PREVIEW)
    if (activeGuides.length === 0) return null

    // Sort by priority and get best guides for each axis
    const sortedGuides = [...activeGuides].sort(compareGuidePriority)
    const bestVertical = sortedGuides.find((g) => g.type === 'vertical')
    const bestHorizontal = sortedGuides.find((g) => g.type === 'horizontal')

    if (!bestVertical && !bestHorizontal) return null

    // Calculate snapped position with ease interpolation
    let snappedLeft = bounds.left
    let snappedTop = bounds.top
    const appliedGuides: AlignmentGuide[] = []
    let isSignificant = false

    if (bestVertical) {
      const snapTarget = bestVertical.position
      const currentX = objCenterX
      const distance = bestVertical.distance

      // Apply ease-out interpolation in the transition zone (MAGNETIC to PREVIEW)
      let easeFactor = 1.0
      if (distance > SNAP_ZONES.MAGNETIC) {
        const transitionRange = SNAP_ZONES.PREVIEW - SNAP_ZONES.MAGNETIC
        const normalizedDistance = (distance - SNAP_ZONES.MAGNETIC) / transitionRange
        easeFactor = this.config.snapStrength * (1 - normalizedDistance)
        easeFactor = Math.max(0, Math.min(1, easeFactor))
      }

      // Interpolate position
      snappedLeft = bounds.left + (snapTarget - currentX) * easeFactor
      appliedGuides.push(bestVertical)

      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestVertical.priority)) {
        isSignificant = true
      }
    }

    if (bestHorizontal) {
      const snapTarget = bestHorizontal.position
      const currentY = objCenterY
      const distance = bestHorizontal.distance

      // Apply ease-out interpolation
      let easeFactor = 1.0
      if (distance > SNAP_ZONES.MAGNETIC) {
        const transitionRange = SNAP_ZONES.PREVIEW - SNAP_ZONES.MAGNETIC
        const normalizedDistance = (distance - SNAP_ZONES.MAGNETIC) / transitionRange
        easeFactor = this.config.snapStrength * (1 - normalizedDistance)
        easeFactor = Math.max(0, Math.min(1, easeFactor))
      }

      // Interpolate position
      snappedTop = bounds.top + (snapTarget - currentY) * easeFactor
      appliedGuides.push(bestHorizontal)

      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestHorizontal.priority)) {
        isSignificant = true
      }
    }

    return {
      position: {
        left: snappedLeft,
        top: snappedTop,
      },
      appliedGuides,
      isSignificant,
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SnapConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
