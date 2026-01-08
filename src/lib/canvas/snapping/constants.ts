import type { AlignmentGuide } from './types'
import { GuidePriority } from './types'

// Re-export GuidePriority for use in other modules
export { GuidePriority }

/**
 * Figma-style guide colors (magenta theme with WCAG AAA compliance)
 */
export const GUIDE_COLORS = {
  /** Primary alignment guide color (semi-transparent magenta) */
  alignmentGuide: 'rgba(255, 0, 127, 0.65)',
  /** Hard snap indicator color (solid magenta) */
  alignmentGuideHardSnap: 'rgba(255, 0, 127, 1.0)',
  /** Canvas center guide color (brighter for visibility) */
  canvasCenter: 'rgba(255, 0, 127, 0.85)',
  /** Canvas edge guide color */
  canvasEdge: 'rgba(255, 0, 127, 0.55)',
  /** Grid background color (subtle) */
  grid: 'rgba(255, 0, 127, 0.15)',
} as const

/**
 * Snap zone thresholds (pixels)
 */
export const SNAP_ZONES = {
  /** Distance where guide preview appears */
  PREVIEW: 12,
  /** Distance where hard magnetic snap occurs */
  MAGNETIC: 5,
  /** Maximum distance to detect nearby objects */
  NEAR_MISS: 20,
  /** Minimum distance between guides to merge them */
  GUIDE_MERGE_THRESHOLD: 2,
} as const

/**
 * Animation timing constants (milliseconds)
 */
export const ANIMATION_TIMINGS = {
  /** Guide fade-in duration */
  guideAppear: 150,
  /** Guide fade-out duration */
  guideDisappear: 100,
  /** Hard snap pulse animation duration */
  hardSnapPulse: 300,
  /** Position interpolation interval (60fps) */
  positionSmooth: 16,
} as const

/**
 * Visual styles for different guide states
 */
export const GUIDE_STYLES = {
  preview: {
    strokeWidth: 1,
    opacity: 0.4,
  },
  active: {
    strokeWidth: 1.5,
    opacity: 0.65,
  },
  hardSnap: {
    strokeWidth: 2,
    opacity: 1.0,
  },
  canvasCenter: {
    strokeWidth: 2.5,
    opacity: 0.85,
  },
} as const

/**
 * Maximum number of guides to display simultaneously
 */
export const MAX_VISIBLE_GUIDES = 5

/**
 * Priority levels that trigger screen reader announcements
 * (only canvas center and canvas edge)
 */
export const SIGNIFICANT_SNAP_PRIORITIES: GuidePriority[] = [
  GuidePriority.CANVAS_CENTER,
  GuidePriority.CANVAS_EDGE,
]

/**
 * Priority weights for tie-breaking (higher = more important)
 */
export const GUIDE_PRIORITY_WEIGHTS: Record<string, number> = {
  canvas: 1000,
  edge: 500,
  center: 300,
  spacing: 200,
}

/**
 * Compare two guides by priority with tie-breaking
 * Returns negative if a has higher priority, positive if b has higher priority
 */
export function compareGuidePriority(a: AlignmentGuide, b: AlignmentGuide): number {
  // First compare by effective priority
  const aEffective = a.priority + (a.distanceFromObject / 100) * 0.5 - (1 - a.distance / SNAP_ZONES.PREVIEW) * 0.3
  const bEffective = b.priority + (b.distanceFromObject / 100) * 0.5 - (1 - b.distance / SNAP_ZONES.PREVIEW) * 0.3
  
  if (Math.abs(aEffective - bEffective) > 0.01) {
    return aEffective - bEffective
  }
  
  // Tie-breaker: canvas guides beat object guides
  const aWeight = GUIDE_PRIORITY_WEIGHTS[a.guideType] || 0
  const bWeight = GUIDE_PRIORITY_WEIGHTS[b.guideType] || 0
  
  if (aWeight !== bWeight) {
    return bWeight - aWeight // Higher weight wins (negative = a wins)
  }
  
  // Final tie-breaker: first detected wins
  return 0
}
