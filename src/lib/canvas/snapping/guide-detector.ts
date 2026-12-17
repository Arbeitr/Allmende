import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide } from './types'
import { GuidePriority } from './types'
import { SNAP_ZONES, compareGuidePriority, MAX_VISIBLE_GUIDES, zoomScaled } from './constants'

/**
 * Generate unique ID for a guide
 */
function generateGuideId(guide: Partial<AlignmentGuide>, sourceObj?: FabricObject): string {
  let sourceId = 'canvas'
  if (sourceObj) {
    // Use stable object name/ID instead of bounds (which change during drag)
    sourceId = (sourceObj as any).name || (sourceObj as any).id || 'unknown'
  }
  const parts = [guide.type, guide.position?.toFixed(1), guide.guideType, guide.snapEdge, sourceId]
  return parts.join('-')
}

/**
 * Detects alignment guides for canvas snapping
 */
export class GuideDetector {
  /**
   * Detect guides for canvas center and edges
   */
  detectCanvasGuides(
    obj: FabricObject,
    canvasWidth: number,
    canvasHeight: number,
    threshold: number = SNAP_ZONES.PREVIEW,
    zoomLevel: number = 1,
    magneticDistance: number = SNAP_ZONES.MAGNETIC,
  ): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []
    const bounds = obj.getBoundingRect()
    // Guard against objects with invalid/NaN bounding rects
    if (
      !isFinite(bounds.left) ||
      !isFinite(bounds.top) ||
      !isFinite(bounds.width) ||
      !isFinite(bounds.height)
    )
      return guides
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2
    const scaledThreshold = zoomScaled(threshold, zoomLevel)
    const scaledMagnetic = zoomScaled(magneticDistance, zoomLevel)

    // Canvas center - horizontal
    const canvasCenterX = canvasWidth / 2
    const distanceFromCenterX = Math.abs(objCenterX - canvasCenterX)
    if (distanceFromCenterX <= scaledThreshold) {
      const guide: Partial<AlignmentGuide> = {
        type: 'vertical',
        position: canvasCenterX,
        start: 0,
        end: canvasHeight,
        distance: distanceFromCenterX,
        distanceFromObject: 0,
        isHardSnap: distanceFromCenterX < scaledMagnetic,
        priority: GuidePriority.CANVAS_CENTER,
        guideType: 'canvas',
        snapEdge: 'centerX',
      }
      guides.push({
        ...guide,
        id: generateGuideId(guide),
      } as AlignmentGuide)
    }

    // Canvas center - vertical
    const canvasCenterY = canvasHeight / 2
    const distanceFromCenterY = Math.abs(objCenterY - canvasCenterY)
    if (distanceFromCenterY <= scaledThreshold) {
      const guide: Partial<AlignmentGuide> = {
        type: 'horizontal',
        position: canvasCenterY,
        start: 0,
        end: canvasWidth,
        distance: distanceFromCenterY,
        distanceFromObject: 0,
        isHardSnap: distanceFromCenterY < scaledMagnetic,
        priority: GuidePriority.CANVAS_CENTER,
        guideType: 'canvas',
        snapEdge: 'centerY',
      }
      guides.push({
        ...guide,
        id: generateGuideId(guide),
      } as AlignmentGuide)
    }

    // Canvas edges
    const edges: Array<{
      position: number
      distance: number
      type: 'vertical' | 'horizontal'
      snapEdge: AlignmentGuide['snapEdge']
    }> = [
      { position: 0, distance: Math.abs(bounds.left), type: 'vertical', snapEdge: 'left' },
      {
        position: canvasWidth,
        distance: Math.abs(bounds.left + bounds.width - canvasWidth),
        type: 'vertical',
        snapEdge: 'right',
      },
      { position: 0, distance: Math.abs(bounds.top), type: 'horizontal', snapEdge: 'top' },
      {
        position: canvasHeight,
        distance: Math.abs(bounds.top + bounds.height - canvasHeight),
        type: 'horizontal',
        snapEdge: 'bottom',
      },
    ]

    edges.forEach((edge) => {
      if (edge.distance <= scaledThreshold) {
        const guide: Partial<AlignmentGuide> = {
          type: edge.type,
          position: edge.position,
          start: 0,
          end: edge.type === 'vertical' ? canvasHeight : canvasWidth,
          distance: edge.distance,
          distanceFromObject: 0,
          isHardSnap: edge.distance < scaledMagnetic,
          priority: GuidePriority.CANVAS_EDGE,
          guideType: 'canvas',
          snapEdge: edge.snapEdge,
        }
        guides.push({
          ...guide,
          id: generateGuideId(guide),
        } as AlignmentGuide)
      }
    })

    return guides
  }

  /**
   * Detect edge and center alignment with nearby objects
   */
  detectEdgeAlignment(
    obj: FabricObject,
    nearbyObjects: FabricObject[],
    threshold: number = SNAP_ZONES.PREVIEW,
    zoomLevel: number = 1,
    magneticDistance: number = SNAP_ZONES.MAGNETIC,
  ): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []
    const bounds = obj.getBoundingRect()
    // Guard against objects with invalid/NaN bounding rects (e.g. removed/corrupt objects)
    if (
      !isFinite(bounds.left) ||
      !isFinite(bounds.top) ||
      !isFinite(bounds.width) ||
      !isFinite(bounds.height)
    )
      return guides
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2
    const scaledThreshold = zoomScaled(threshold, zoomLevel)
    const scaledMagnetic = zoomScaled(magneticDistance, zoomLevel)

    // 6 alignment points per object
    const objPoints = {
      left: bounds.left,
      centerX: objCenterX,
      right: bounds.left + bounds.width,
      top: bounds.top,
      centerY: objCenterY,
      bottom: bounds.top + bounds.height,
    }

    nearbyObjects.forEach((targetObj) => {
      const targetBounds = targetObj.getBoundingRect()
      // Skip objects with invalid/NaN bounding rects
      if (
        !isFinite(targetBounds.left) ||
        !isFinite(targetBounds.top) ||
        !isFinite(targetBounds.width) ||
        !isFinite(targetBounds.height)
      )
        return
      const targetCenterX = targetBounds.left + targetBounds.width / 2
      const targetCenterY = targetBounds.top + targetBounds.height / 2

      // Calculate distance between object centers for priority weighting
      const dx = objCenterX - targetCenterX
      const dy = objCenterY - targetCenterY
      const distanceFromObject = Math.sqrt(dx * dx + dy * dy)

      const targetPoints = {
        left: targetBounds.left,
        centerX: targetCenterX,
        right: targetBounds.left + targetBounds.width,
        top: targetBounds.top,
        centerY: targetCenterY,
        bottom: targetBounds.top + targetBounds.height,
      }

      // Vertical guides (left, center, right alignment)
      const verticalAlignments: Array<{
        objKey: keyof typeof objPoints
        targetKey: keyof typeof targetPoints
        priority: GuidePriority
        guideType: 'edge' | 'center'
      }> = [
        {
          objKey: 'left',
          targetKey: 'left',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'left',
          targetKey: 'right',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'right',
          targetKey: 'left',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'right',
          targetKey: 'right',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'centerX',
          targetKey: 'centerX',
          priority: GuidePriority.SIBLING_CENTER,
          guideType: 'center',
        },
      ]

      verticalAlignments.forEach(({ objKey, targetKey, priority, guideType }) => {
        const distance = Math.abs(objPoints[objKey] - targetPoints[targetKey])
        if (distance <= scaledThreshold) {
          const guide: Partial<AlignmentGuide> = {
            type: 'vertical',
            position: targetPoints[targetKey],
            start: Math.min(bounds.top, targetBounds.top),
            end: Math.max(bounds.top + bounds.height, targetBounds.top + targetBounds.height),
            distance,
            distanceFromObject,
            isHardSnap: distance < scaledMagnetic,
            priority: distanceFromObject > 200 ? GuidePriority.DISTANT : priority,
            guideType,
            snapEdge: objKey as AlignmentGuide['snapEdge'],
            sourceObject: targetObj,
          }
          guides.push({
            ...guide,
            id: generateGuideId(guide, targetObj),
          } as AlignmentGuide)
        }
      })

      // Horizontal guides (top, center, bottom alignment)
      const horizontalAlignments: Array<{
        objKey: keyof typeof objPoints
        targetKey: keyof typeof targetPoints
        priority: GuidePriority
        guideType: 'edge' | 'center'
      }> = [
        {
          objKey: 'top',
          targetKey: 'top',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'top',
          targetKey: 'bottom',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'bottom',
          targetKey: 'top',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'bottom',
          targetKey: 'bottom',
          priority: GuidePriority.SIBLING_EDGE,
          guideType: 'edge',
        },
        {
          objKey: 'centerY',
          targetKey: 'centerY',
          priority: GuidePriority.SIBLING_CENTER,
          guideType: 'center',
        },
      ]

      horizontalAlignments.forEach(({ objKey, targetKey, priority, guideType }) => {
        const distance = Math.abs(objPoints[objKey] - targetPoints[targetKey])
        if (distance <= scaledThreshold) {
          const guide: Partial<AlignmentGuide> = {
            type: 'horizontal',
            position: targetPoints[targetKey],
            start: Math.min(bounds.left, targetBounds.left),
            end: Math.max(bounds.left + bounds.width, targetBounds.left + targetBounds.width),
            distance,
            distanceFromObject,
            isHardSnap: distance < scaledMagnetic,
            priority: distanceFromObject > 200 ? GuidePriority.DISTANT : priority,
            guideType,
            snapEdge: objKey as AlignmentGuide['snapEdge'],
            sourceObject: targetObj,
          }
          guides.push({
            ...guide,
            id: generateGuideId(guide, targetObj),
          } as AlignmentGuide)
        }
      })
    })

    return guides
  }

  /**
   * Smart spacing detection removed for simplicity
   */
  detectSmartSpacing(
    obj: FabricObject,
    nearbyObjects: FabricObject[],
    threshold: number = SNAP_ZONES.PREVIEW,
  ): AlignmentGuide[] {
    return [] // Smart spacing removed for simplicity
  }

  /**
   * Filter, merge, and prioritize guides
   */
  filterAndPrioritize(guides: AlignmentGuide[]): AlignmentGuide[] {
    if (guides.length === 0) return guides

    // Filter out any guides with NaN/invalid position
    const valid = guides.filter((g) => g && isFinite(g.position) && isFinite(g.distance))
    if (valid.length === 0) return []

    // Sort by priority
    const sorted = [...valid].sort(compareGuidePriority)

    // Merge guides that are very close together
    const merged: AlignmentGuide[] = []
    sorted.forEach((guide) => {
      const existing = merged.find(
        (g) =>
          g.type === guide.type &&
          Math.abs(g.position - guide.position) < SNAP_ZONES.GUIDE_MERGE_THRESHOLD,
      )

      if (existing) {
        // Keep the higher priority guide
        if (compareGuidePriority(guide, existing) < 0) {
          const index = merged.indexOf(existing)
          merged[index] = guide
        }
      } else {
        merged.push(guide)
      }
    })

    // Limit to max visible guides
    return merged.slice(0, MAX_VISIBLE_GUIDES)
  }
}
