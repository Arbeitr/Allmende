/**
 * Canvas Guides & Grid Utility
 *
 * Provides smart alignment guides, snap-to-grid, and measurement labels
 * for Fabric.js canvas with Figma-style visual feedback.
 */

import type { FabricObject } from 'fabric'

// Figma-style violet colors (WCAG compliant)
export const GUIDE_COLORS = {
  grid: 'rgba(139, 92, 246, 0.3)', // violet-500 at 30% opacity (increased for contrast)
  alignmentGuide: 'rgba(139, 92, 246, 0.7)', // violet-500 at 70%
  alignmentGuideHardSnap: '#8b5cf6', // violet-500 solid (hard snap indicator)
  snapIndicator: '#8b5cf6', // violet-500 solid
  measurementText: '#8b5cf6',
  measurementBg: 'rgba(139, 92, 246, 0.1)',
}

// Snap zones for different behaviors
export const SNAP_ZONES = {
  PREVIEW: 8, // Show guide preview
  MAGNETIC: 5, // Hard snap zone (stronger magnetic pull)
}

// Ease factor for smooth interpolation (Adobe XD/Figma standard)
export const SNAP_EASE_FACTOR = 0.35

export interface AlignmentGuide {
  type: 'vertical' | 'horizontal'
  position: number
  start: number
  end: number
  distance: number // Distance from target position
  isHardSnap: boolean // Within magnetic snap zone
  priority: number // Guide priority (0=highest)
}

export interface MeasurementLabel {
  x: number
  y: number
  value: string
  orientation: 'horizontal' | 'vertical'
}

/**
 * Get bounding box of a Fabric object
 */
function getBoundingBox(obj: FabricObject) {
  const coords = obj.getCoords()
  const xs = coords.map((p) => p.x)
  const ys = coords.map((p) => p.y)

  return {
    left: Math.min(...xs),
    top: Math.min(...ys),
    right: Math.max(...xs),
    bottom: Math.max(...ys),
    centerX: (Math.min(...xs) + Math.max(...xs)) / 2,
    centerY: (Math.min(...ys) + Math.max(...ys)) / 2,
    width: Math.max(...xs) - Math.min(...xs),
    height: Math.max(...ys) - Math.min(...ys),
  }
}

/**
 * Detect alignment guides for a moving object
 * Only checks objects within radiusPx radius for performance
 */
export function detectAlignmentGuides(
  movingObj: FabricObject,
  allObjects: FabricObject[],
  snapThreshold: number = 8,
  radiusPx: number = 200,
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []
  const movingBox = getBoundingBox(movingObj)

  // Filter to nearby objects only
  const nearbyObjects = allObjects.filter((obj) => {
    if (obj === movingObj) return false
    const box = getBoundingBox(obj)
    const distance = Math.sqrt(
      Math.pow(box.centerX - movingBox.centerX, 2) + Math.pow(box.centerY - movingBox.centerY, 2),
    )
    return distance <= radiusPx
  })

  nearbyObjects.forEach((obj) => {
    const box = getBoundingBox(obj)

    // Vertical alignment (left, center, right edges)
    const leftDist = Math.abs(movingBox.left - box.left)
    if (leftDist < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.left,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
        distance: leftDist,
        isHardSnap: leftDist < SNAP_ZONES.MAGNETIC,
        priority: 1, // Edge alignment
      })
    }
    const centerXDist = Math.abs(movingBox.centerX - box.centerX)
    if (centerXDist < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.centerX,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
        distance: centerXDist,
        isHardSnap: centerXDist < SNAP_ZONES.MAGNETIC,
        priority: 2, // Center alignment less important
      })
    }
    const rightDist = Math.abs(movingBox.right - box.right)
    if (rightDist < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.right,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
        distance: rightDist,
        isHardSnap: rightDist < SNAP_ZONES.MAGNETIC,
        priority: 1, // Edge alignment
      })
    }

    // Horizontal alignment (top, center, bottom edges)
    const topDist = Math.abs(movingBox.top - box.top)
    if (topDist < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.top,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
        distance: topDist,
        isHardSnap: topDist < SNAP_ZONES.MAGNETIC,
        priority: 1, // Edge alignment
      })
    }
    const centerYDist = Math.abs(movingBox.centerY - box.centerY)
    if (centerYDist < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.centerY,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
        distance: centerYDist,
        isHardSnap: centerYDist < SNAP_ZONES.MAGNETIC,
        priority: 2, // Center alignment less important
      })
    }
    const bottomDist = Math.abs(movingBox.bottom - box.bottom)
    if (bottomDist < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.bottom,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
        distance: bottomDist,
        isHardSnap: bottomDist < SNAP_ZONES.MAGNETIC,
        priority: 1, // Edge alignment
      })
    }
  })

  // Remove duplicate guides
  return guides.filter(
    (guide, index, self) =>
      index ===
      self.findIndex(
        (g) => g.type === guide.type && Math.abs(g.position - guide.position) < 1),
  )
}

/**
 * Snap object to grid
 */
export function snapToGrid(position: number, gridSpacing: number): number {
  return Math.round(position / gridSpacing) * gridSpacing
}

/**
 * Generate grid lines for SVG rendering
 */
export function generateGridLines(
  width: number,
  height: number,
  spacing: number
): { vertical: number[]; horizontal: number[] } {
  const vertical: number[] = []
  const horizontal: number[] = []

  // Generate vertical lines
  for (let x = 0; x <= width; x += spacing) {
    vertical.push(x)
  }

  // Generate horizontal lines
  for (let y = 0; y <= height; y += spacing) {
    horizontal.push(y)
  }

  return { vertical, horizontal }
}

/**
 * Calculate measurement labels between aligned objects
 */
export function calculateMeasurements(
  obj1: FabricObject,
  obj2: FabricObject
): MeasurementLabel[] {
  const box1 = getBoundingBox(obj1)
  const box2 = getBoundingBox(obj2)
  const labels: MeasurementLabel[] = []

  // Horizontal spacing
  if (box1.right < box2.left) {
    const distance = Math.round(box2.left - box1.right)
    labels.push({
      x: (box1.right + box2.left) / 2,
      y: (box1.centerY + box2.centerY) / 2,
      value: `${distance}px`,
      orientation: 'horizontal',
    })
  } else if (box2.right < box1.left) {
    const distance = Math.round(box1.left - box2.right)
    labels.push({
      x: (box2.right + box1.left) / 2,
      y: (box1.centerY + box2.centerY) / 2,
      value: `${distance}px`,
      orientation: 'horizontal',
    })
  }

  // Vertical spacing
  if (box1.bottom < box2.top) {
    const distance = Math.round(box2.top - box1.bottom)
    labels.push({
      x: (box1.centerX + box2.centerX) / 2,
      y: (box1.bottom + box2.top) / 2,
      value: `${distance}px`,
      orientation: 'vertical',
    })
  } else if (box2.bottom < box1.top) {
    const distance = Math.round(box1.top - box2.bottom)
    labels.push({
      x: (box1.centerX + box2.centerX) / 2,
      y: (box2.bottom + box1.top) / 2,
      value: `${distance}px`,
      orientation: 'vertical',
    })
  }

  return labels
}

/**
 * Detect canvas edge and center alignment guides
 * Highest priority guides (canvas structure)
 */
export function detectCanvasGuides(
  movingObj: FabricObject,
  canvasWidth: number,
  canvasHeight: number,
  snapThreshold: number = 8,
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []
  const movingBox = getBoundingBox(movingObj)

  // Canvas vertical center (highest priority)
  const canvasCenterX = canvasWidth / 2
  const centerXDist = Math.abs(movingBox.centerX - canvasCenterX)
  if (centerXDist < snapThreshold) {
    guides.push({
      type: 'vertical',
      position: canvasCenterX,
      start: 0,
      end: canvasHeight,
      distance: centerXDist,
      isHardSnap: centerXDist < SNAP_ZONES.MAGNETIC,
      priority: 0, // Highest priority
    })
  }

  // Canvas horizontal center (highest priority)
  const canvasCenterY = canvasHeight / 2
  const centerYDist = Math.abs(movingBox.centerY - canvasCenterY)
  if (centerYDist < snapThreshold) {
    guides.push({
      type: 'horizontal',
      position: canvasCenterY,
      start: 0,
      end: canvasWidth,
      distance: centerYDist,
      isHardSnap: centerYDist < SNAP_ZONES.MAGNETIC,
      priority: 0, // Highest priority
    })
  }

  // Canvas left edge
  const leftEdgeDist = Math.abs(movingBox.left - 0)
  if (leftEdgeDist < snapThreshold) {
    guides.push({
      type: 'vertical',
      position: 0,
      start: 0,
      end: canvasHeight,
      distance: leftEdgeDist,
      isHardSnap: leftEdgeDist < SNAP_ZONES.MAGNETIC,
      priority: 1,
    })
  }

  // Canvas right edge
  const rightEdgeDist = Math.abs(movingBox.right - canvasWidth)
  if (rightEdgeDist < snapThreshold) {
    guides.push({
      type: 'vertical',
      position: canvasWidth,
      start: 0,
      end: canvasHeight,
      distance: rightEdgeDist,
      isHardSnap: rightEdgeDist < SNAP_ZONES.MAGNETIC,
      priority: 1,
    })
  }

  // Canvas top edge
  const topEdgeDist = Math.abs(movingBox.top - 0)
  if (topEdgeDist < snapThreshold) {
    guides.push({
      type: 'horizontal',
      position: 0,
      start: 0,
      end: canvasWidth,
      distance: topEdgeDist,
      isHardSnap: topEdgeDist < SNAP_ZONES.MAGNETIC,
      priority: 1,
    })
  }

  // Canvas bottom edge
  const bottomEdgeDist = Math.abs(movingBox.bottom - canvasHeight)
  if (bottomEdgeDist < snapThreshold) {
    guides.push({
      type: 'horizontal',
      position: canvasHeight,
      start: 0,
      end: canvasWidth,
      distance: bottomEdgeDist,
      isHardSnap: bottomEdgeDist < SNAP_ZONES.MAGNETIC,
      priority: 1,
    })
  }

  return guides
}

/**
 * Ease-out interpolation for smooth snapping (Adobe XD/Figma standard)
 */
export function interpolateSnap(
  currentPos: number,
  targetPos: number,
  easeFactor: number = SNAP_EASE_FACTOR,
): number {
  const diff = targetPos - currentPos
  return currentPos + diff * easeFactor
}

/**
 * Apply smart snapping to object position
 * Returns adjusted position or null if no snap
 */
export function applySmartSnap(
  obj: FabricObject,
  guides: AlignmentGuide[],
  easeFactor: number = SNAP_EASE_FACTOR,
): { left?: number; top?: number } | null {
  if (guides.length === 0) return null

  const box = getBoundingBox(obj)
  const result: { left?: number; top?: number } = {}

  // Find best vertical guide (lowest priority number, then closest distance)
  const verticalGuides = guides.filter((g) => g.type === 'vertical')
  if (verticalGuides.length > 0) {
    const bestVertical = verticalGuides.reduce((best, guide) => {
      if (guide.priority < best.priority) return guide
      if (guide.priority === best.priority && guide.distance < best.distance) return guide
      return best
    })

    // Calculate target left position based on which edge is aligning
    let targetLeft = obj.left || 0
    if (Math.abs(box.left - bestVertical.position) < SNAP_ZONES.PREVIEW) {
      targetLeft = (obj.left || 0) + (bestVertical.position - box.left)
    } else if (Math.abs(box.centerX - bestVertical.position) < SNAP_ZONES.PREVIEW) {
      targetLeft = (obj.left || 0) + (bestVertical.position - box.centerX)
    } else if (Math.abs(box.right - bestVertical.position) < SNAP_ZONES.PREVIEW) {
      targetLeft = (obj.left || 0) + (bestVertical.position - box.right)
    }

    result.left = interpolateSnap(obj.left || 0, targetLeft, easeFactor)
  }

  // Find best horizontal guide
  const horizontalGuides = guides.filter((g) => g.type === 'horizontal')
  if (horizontalGuides.length > 0) {
    const bestHorizontal = horizontalGuides.reduce((best, guide) => {
      if (guide.priority < best.priority) return guide
      if (guide.priority === best.priority && guide.distance < best.distance) return guide
      return best
    })

    // Calculate target top position
    let targetTop = obj.top || 0
    if (Math.abs(box.top - bestHorizontal.position) < SNAP_ZONES.PREVIEW) {
      targetTop = (obj.top || 0) + (bestHorizontal.position - box.top)
    } else if (Math.abs(box.centerY - bestHorizontal.position) < SNAP_ZONES.PREVIEW) {
      targetTop = (obj.top || 0) + (bestHorizontal.position - box.centerY)
    } else if (Math.abs(box.bottom - bestHorizontal.position) < SNAP_ZONES.PREVIEW) {
      targetTop = (obj.top || 0) + (bestHorizontal.position - box.bottom)
    }

    result.top = interpolateSnap(obj.top || 0, targetTop, easeFactor)
  }

  return Object.keys(result).length > 0 ? result : null
}

/**
 * Apply grid snapping to object position
 */
export function applyGridSnap(
  obj: FabricObject,
  gridSpacing: number,
  easeFactor: number = SNAP_EASE_FACTOR,
): { left: number; top: number } {
  const currentLeft = obj.left || 0
  const currentTop = obj.top || 0

  const snappedLeft = snapToGrid(currentLeft, gridSpacing)
  const snappedTop = snapToGrid(currentTop, gridSpacing)

  return {
    left: interpolateSnap(currentLeft, snappedLeft, easeFactor),
    top: interpolateSnap(currentTop, snappedTop, easeFactor),
  }
}
