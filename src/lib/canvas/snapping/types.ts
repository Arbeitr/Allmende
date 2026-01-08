import type { Object as FabricObject } from 'fabric'

/**
 * Priority levels for alignment guides (lower = higher priority)
 * Rebalanced to strongly favor edge and center alignment
 */
export enum GuidePriority {
  CANVAS_CENTER = 0,
  SIBLING_CENTER = 1,    // Promoted - center alignment is key
  CANVAS_EDGE = 2,
  SIBLING_EDGE = 3,      // Promoted - edge alignment is key
  NEARBY_CENTER = 4,     // Centers prioritized over distant edges
  NEARBY_EDGE = 5,
  DISTANT = 6,
}

/**
 * Alignment guide detected during object movement
 */
export interface AlignmentGuide {
  /** Unique identifier for guide comparison */
  id: string
  /** Guide orientation */
  type: 'vertical' | 'horizontal'
  /** Position of the guide line (x for vertical, y for horizontal) */
  position: number
  /** Start coordinate of the guide line */
  start: number
  /** End coordinate of the guide line */
  end: number
  /** Distance from snap point to guide */
  distance: number
  /** Distance between moving object and source object centers */
  distanceFromObject: number
  /** Whether this is a hard magnetic snap (within MAGNETIC zone) */
  isHardSnap: boolean
  /** Whether this guide is currently locked (temporal resistance) */
  isLocked?: boolean
  /** Base priority level */
  priority: GuidePriority
  /** Type of guide for visual distinction */
  guideType: 'canvas' | 'edge' | 'center' | 'spacing'
  /** Source object that generated this guide (if applicable) */
  sourceObject?: FabricObject
}

/**
 * Snap lock state for temporal resistance
 */
export interface SnapLockState {
  /** Currently locked guides (X and Y independent) */
  lockedGuides: {
    vertical?: AlignmentGuide
    horizontal?: AlignmentGuide
  }
  /** Timestamp when lock was engaged */
  lockTimestamp: number
  /** Current lock strength (0-1, decays over time) */
  lockStrength: number
}

/**
 * Result of snap calculation
 */
export interface SnapResult {
  /** Snapped position to apply to object */
  position: {
    left: number
    top: number
  }
  /** Guides that were applied for this snap */
  appliedGuides: AlignmentGuide[]
  /** Whether this snap is significant enough to announce to screen readers */
  isSignificant: boolean
  /** Whether snap is currently locked */
  isLocked?: boolean
}

/**
 * Configuration for snapping behavior
 */
export interface SnapConfig {
  /** Whether snapping is enabled */
  enabled: boolean
  /** Distance (px) where guide preview appears */
  previewDistance: number
  /** Distance (px) where hard magnetic snap occurs */
  magneticDistance: number
  /** Interpolation strength for smooth snapping (0-1) */
  snapStrength: number
  /** Snap to nearby objects */
  snapToObjects: boolean
  /** Snap to canvas center and edges */
  snapToCanvas: boolean
  /** Snap to grid */
  snapToGrid: boolean
  /** Enable debug logging and visualizations */
  debug?: boolean
  /** Enable snap lock (temporal resistance) */
  enableSnapLock?: boolean
  /** Duration of full snap lock (ms) */
  snapLockDuration?: number
  /** Duration of lock decay fade (ms) */
  snapLockDecay?: number
  /** Distance multiplier to break locked snap (e.g., 1.67 = 25px break for 15px engage) */
  snapBreakMultiplier?: number
}

/**
 * SVG line data for rendering alignment guides
 */
export interface SVGLineData {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  strokeWidth: number
  className: string
}
