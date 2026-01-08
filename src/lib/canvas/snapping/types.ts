import type { Object as FabricObject } from 'fabric'

/**
 * Priority levels for alignment guides (lower = higher priority)
 */
export enum GuidePriority {
  CANVAS_CENTER = 0,
  CANVAS_EDGE = 1,
  SIBLING_EDGE = 2,
  SIBLING_CENTER = 3,
  NEARBY_EDGE = 4,
  NEARBY_CENTER = 5,
  DISTANT = 6,
}

/**
 * Alignment guide detected during object movement
 */
export interface AlignmentGuide {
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
  /** Base priority level */
  priority: GuidePriority
  /** Type of guide for visual distinction */
  guideType: 'canvas' | 'edge' | 'center' | 'spacing'
  /** Source object that generated this guide (if applicable) */
  sourceObject?: FabricObject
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
