import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide, SnapResult, SnapConfig } from './types'
import { SNAP_ZONES, SIGNIFICANT_SNAP_PRIORITIES, DEBUG } from './constants'

/**
 * Simple binary snapping calculator
 * Within 5px = 100% snap, outside = no snap
 */
export class SnapCalculator {
  constructor(private config: SnapConfig) {}

  /**
   * Calculate snapped position with binary hard snap
   * No interpolation, no temporal resistance - just precise snapping
   */
  calculateSnapPosition(obj: FabricObject, guides: AlignmentGuide[]): SnapResult | null {
    if (guides.length === 0) return null

    const bounds = obj.getBoundingRect()
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2

    // Only snap if within MAGNETIC zone (5px) - already sorted by priority
    const bestVertical = guides.find((g) => 
      g.type === 'vertical' && g.distance < SNAP_ZONES.MAGNETIC
    )
    const bestHorizontal = guides.find((g) => 
      g.type === 'horizontal' && g.distance < SNAP_ZONES.MAGNETIC
    )

    if (!bestVertical && !bestHorizontal) return null

    // Binary snap: 100% snap to exact position (no interpolation)
    let snappedLeft = bounds.left
    let snappedTop = bounds.top
    const appliedGuides: AlignmentGuide[] = []
    let isSignificant = false

    // Vertical snap (X axis)
    if (bestVertical) {
      // Snap object center exactly to guide position
      snappedLeft = bestVertical.position - bounds.width / 2
      appliedGuides.push(bestVertical)
      
      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestVertical.priority)) {
        isSignificant = true
      }
      
      DEBUG.log('snap', `⚡ X: ${objCenterX.toFixed(1)} → ${bestVertical.position.toFixed(1)} (${bestVertical.distance.toFixed(1)}px)`)
    }

    // Horizontal snap (Y axis)
    if (bestHorizontal) {
      // Snap object center exactly to guide position
      snappedTop = bestHorizontal.position - bounds.height / 2
      appliedGuides.push(bestHorizontal)
      
      if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestHorizontal.priority)) {
        isSignificant = true
      }
      
      DEBUG.log('snap', `⚡ Y: ${objCenterY.toFixed(1)} → ${bestHorizontal.position.toFixed(1)} (${bestHorizontal.distance.toFixed(1)}px)`)
    }

    return {
      position: { left: snappedLeft, top: snappedTop },
      appliedGuides,
      isSignificant,
    }
  }

  updateConfig(config: Partial<SnapConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
