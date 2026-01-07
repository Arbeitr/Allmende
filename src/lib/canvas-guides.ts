/**
 * Canvas Guides & Grid Utility
 *
 * Provides smart alignment guides, snap-to-grid, and measurement labels
 * for Fabric.js canvas with Figma-style visual feedback.
 */

import type { FabricObject } from 'fabric'

// Figma-style violet colors
export const GUIDE_COLORS = {
  grid: 'rgba(139, 92, 246, 0.15)', // violet-500 at 15% opacity
  alignmentGuide: 'rgba(139, 92, 246, 0.7)', // violet-500 at 70%
  snapIndicator: '#8b5cf6', // violet-500 solid
  measurementText: '#8b5cf6',
  measurementBg: 'rgba(139, 92, 246, 0.1)',
}

export interface AlignmentGuide {
  type: 'vertical' | 'horizontal'
  position: number
  start: number
  end: number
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
  radiusPx: number = 200
): AlignmentGuide[] {
  const guides: AlignmentGuide[] = []
  const movingBox = getBoundingBox(movingObj)

  // Filter to nearby objects only
  const nearbyObjects = allObjects.filter((obj) => {
    if (obj === movingObj) return false
    const box = getBoundingBox(obj)
    const distance = Math.sqrt(
      Math.pow(box.centerX - movingBox.centerX, 2) + Math.pow(box.centerY - movingBox.centerY, 2)
    )
    return distance <= radiusPx
  })

  nearbyObjects.forEach((obj) => {
    const box = getBoundingBox(obj)

    // Vertical alignment (left, center, right edges)
    if (Math.abs(movingBox.left - box.left) < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.left,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
      })
    }
    if (Math.abs(movingBox.centerX - box.centerX) < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.centerX,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
      })
    }
    if (Math.abs(movingBox.right - box.right) < snapThreshold) {
      guides.push({
        type: 'vertical',
        position: box.right,
        start: Math.min(movingBox.top, box.top),
        end: Math.max(movingBox.bottom, box.bottom),
      })
    }

    // Horizontal alignment (top, center, bottom edges)
    if (Math.abs(movingBox.top - box.top) < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.top,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
      })
    }
    if (Math.abs(movingBox.centerY - box.centerY) < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.centerY,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
      })
    }
    if (Math.abs(movingBox.bottom - box.bottom) < snapThreshold) {
      guides.push({
        type: 'horizontal',
        position: box.bottom,
        start: Math.min(movingBox.left, box.left),
        end: Math.max(movingBox.right, box.right),
      })
    }
  })

  // Remove duplicate guides
  return guides.filter(
    (guide, index, self) =>
      index ===
      self.findIndex(
        (g) => g.type === guide.type && Math.abs(g.position - guide.position) < 1
      )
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
