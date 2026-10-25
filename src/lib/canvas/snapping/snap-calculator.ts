import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide, SnapResult, SnapConfig } from './types'
import { SNAP_ZONES, SIGNIFICANT_SNAP_PRIORITIES, DEBUG, zoomScaled } from './constants'

/**
 * Simple binary snapping calculator with edge-aware math
 * Within magnetic zone = 100% snap, outside = no snap
 */
export class SnapCalculator {
  constructor(private config: SnapConfig) {}

  /**
   * Calculate snapped position using the guide's snapEdge
   * to determine which part of the object aligns to the guide position
   */
  calculateSnapPosition(
    obj: FabricObject,
    guides: AlignmentGuide[],
    zoomLevel: number = 1,
  ): SnapResult | null {
    if (guides.length === 0) return null

    const bounds = obj.getBoundingRect()
    // Guard against NaN/undefined bounds
    if (
      !bounds ||
      !isFinite(bounds.left) ||
      !isFinite(bounds.top) ||
      !isFinite(bounds.width) ||
      !isFinite(bounds.height)
    ) {
      return null
    }
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2
    const scaledMagnetic = zoomScaled(
      this.config.magneticDistance ?? SNAP_ZONES.MAGNETIC,
      zoomLevel,
    )

    // Only snap if within MAGNETIC zone - already sorted by priority
    const bestVertical = guides.find((g) => g.type === 'vertical' && g.distance < scaledMagnetic)
    const bestHorizontal = guides.find(
      (g) => g.type === 'horizontal' && g.distance < scaledMagnetic,
    )

    if (!bestVertical && !bestHorizontal) return null

    let snappedLeft = bounds.left
    let snappedTop = bounds.top
    const appliedGuides: AlignmentGuide[] = []
    let isSignificant = false

    // Vertical snap (X axis) — use snapEdge for correct positioning
    if (bestVertical) {
      switch (bestVertical.snapEdge) {
        case 'left':
          snappedLeft = bestVertical.position
          break
        case 'right':
          snappedLeft = bestVertical.position - bounds.width
          break
        case 'centerX':
        default:
          snappedLeft = bestVertical.position - bounds.width / 2
          break
      }
      appliedGuides.push(bestVertical)

      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestVertical.priority)) {
        isSignificant = true
      }

      DEBUG.log(
        'snap',
        `⚡ X[${bestVertical.snapEdge}]: ${objCenterX.toFixed(1)} → ${bestVertical.position.toFixed(1)} (${bestVertical.distance.toFixed(1)}px)`,
      )
    }

    // Horizontal snap (Y axis) — use snapEdge for correct positioning
    if (bestHorizontal) {
      switch (bestHorizontal.snapEdge) {
        case 'top':
          snappedTop = bestHorizontal.position
          break
        case 'bottom':
          snappedTop = bestHorizontal.position - bounds.height
          break
        case 'centerY':
        default:
          snappedTop = bestHorizontal.position - bounds.height / 2
          break
      }
      appliedGuides.push(bestHorizontal)

      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestHorizontal.priority)) {
        isSignificant = true
      }

      DEBUG.log(
        'snap',
        `⚡ Y[${bestHorizontal.snapEdge}]: ${objCenterY.toFixed(1)} → ${bestHorizontal.position.toFixed(1)} (${bestHorizontal.distance.toFixed(1)}px)`,
      )
    }

    // Bounds are the axis-aligned bbox; translate by the bbox delta so rotated or
    // center-origin objects keep their own left/top semantics
    const currentLeft = obj.left ?? bounds.left
    const currentTop = obj.top ?? bounds.top
    return {
      position: {
        left: currentLeft + (snappedLeft - bounds.left),
        top: currentTop + (snappedTop - bounds.top),
      },
      appliedGuides,
      isSignificant,
    }
  }

  updateConfig(config: Partial<SnapConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
