import type { Object as FabricObject } from 'fabric'

/**
 * Priority levels for alignment guides (lower = higher priority)
 * Rebalanced to strongly favor edge and center alignment
 */
export enum GuidePriority {
  CANVAS_CENTER = 0,
  SIBLING_CENTER = 1, // Promoted - center alignment is key
  CANVAS_EDGE = 2,
  SIBLING_EDGE = 3, // Promoted - edge alignment is key
  NEARBY_CENTER = 4, // Centers prioritized over distant edges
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
  /** Base priority level */
  priority: GuidePriority
  /** Type of guide for visual distinction */
  guideType: 'canvas' | 'edge' | 'center' | 'spacing'
  /** Which edge of the moving object triggered this guide */
  snapEdge: 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom'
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
  /** Distance (screen px) within which objects snap; defaults to SNAP_ZONES.MAGNETIC */
  magneticDistance?: number
  /** Snap to nearby objects */
  snapToObjects: boolean
  /** Snap to canvas center and edges */
  snapToCanvas: boolean
  /** Enable debug logging and visualizations */
  debug?: boolean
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
  /** Dash pattern for preview guides (e.g., "4 4" for dashed) */
  strokeDasharray?: string
}
