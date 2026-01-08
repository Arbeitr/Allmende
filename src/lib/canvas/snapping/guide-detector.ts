import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide } from './types'
import { GuidePriority } from './types'
import { SNAP_ZONES, compareGuidePriority, MAX_VISIBLE_GUIDES } from './constants'

/**
 * Generate unique ID for a guide
 */
function generateGuideId(guide: Partial<AlignmentGuide>, sourceObj?: FabricObject): string {
  let sourceId = 'canvas'
  if (sourceObj) {
    const bounds = sourceObj.getBoundingRect()
    // Create a stable ID from object position and size
    sourceId = `obj-${bounds.left.toFixed(0)}-${bounds.top.toFixed(0)}-${bounds.width.toFixed(0)}-${bounds.height.toFixed(0)}`
  }
  const parts = [
    guide.type,
    guide.position?.toFixed(1),
    guide.guideType,
    sourceId,
  ]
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
  ): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []
    const bounds = obj.getBoundingRect()
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2

    // Canvas center - horizontal
    const canvasCenterX = canvasWidth / 2
    const distanceFromCenterX = Math.abs(objCenterX - canvasCenterX)
    if (distanceFromCenterX <= threshold) {
      const guide: Partial<AlignmentGuide> = {
        type: 'vertical',
        position: canvasCenterX,
        start: 0,
        end: canvasHeight,
        distance: distanceFromCenterX,
        distanceFromObject: 0,
        isHardSnap: distanceFromCenterX < SNAP_ZONES.MAGNETIC,
        priority: GuidePriority.CANVAS_CENTER,
        guideType: 'canvas',
      }
      guides.push({
        ...guide,
        id: generateGuideId(guide),
      } as AlignmentGuide)
    }

    // Canvas center - vertical
    const canvasCenterY = canvasHeight / 2
    const distanceFromCenterY = Math.abs(objCenterY - canvasCenterY)
    if (distanceFromCenterY <= threshold) {
      const guide: Partial<AlignmentGuide> = {
        type: 'horizontal',
        position: canvasCenterY,
        start: 0,
        end: canvasWidth,
        distance: distanceFromCenterY,
        distanceFromObject: 0,
        isHardSnap: distanceFromCenterY < SNAP_ZONES.MAGNETIC,
        priority: GuidePriority.CANVAS_CENTER,
        guideType: 'canvas',
      }
      guides.push({
        ...guide,
        id: generateGuideId(guide),
      } as AlignmentGuide)
    }

    // Canvas edges
    const edges = [
      { position: 0, distance: Math.abs(bounds.left), type: 'vertical' as const },
      { position: canvasWidth, distance: Math.abs(bounds.left + bounds.width - canvasWidth), type: 'vertical' as const },
      { position: 0, distance: Math.abs(bounds.top), type: 'horizontal' as const },
      { position: canvasHeight, distance: Math.abs(bounds.top + bounds.height - canvasHeight), type: 'horizontal' as const },
    ]

    edges.forEach((edge) => {
      if (edge.distance <= threshold) {
        const guide: Partial<AlignmentGuide> = {
          type: edge.type,
          position: edge.position,
          start: 0,
          end: edge.type === 'vertical' ? canvasHeight : canvasWidth,
          distance: edge.distance,
          distanceFromObject: 0,
          isHardSnap: edge.distance < SNAP_ZONES.MAGNETIC,
          priority: GuidePriority.CANVAS_EDGE,
          guideType: 'canvas',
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
  ): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []
    const bounds = obj.getBoundingRect()
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2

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
      const verticalAlignments: Array<{ objKey: keyof typeof objPoints; targetKey: keyof typeof targetPoints; priority: GuidePriority; guideType: 'edge' | 'center' }> = [
        { objKey: 'left', targetKey: 'left', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'left', targetKey: 'right', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'right', targetKey: 'left', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'right', targetKey: 'right', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'centerX', targetKey: 'centerX', priority: GuidePriority.SIBLING_CENTER, guideType: 'center' },
      ]

      verticalAlignments.forEach(({ objKey, targetKey, priority, guideType }) => {
        const distance = Math.abs(objPoints[objKey] - targetPoints[targetKey])
        if (distance <= threshold) {
          const guide: Partial<AlignmentGuide> = {
            type: 'vertical',
            position: targetPoints[targetKey],
            start: Math.min(bounds.top, targetBounds.top),
            end: Math.max(bounds.top + bounds.height, targetBounds.top + targetBounds.height),
            distance,
            distanceFromObject,
            isHardSnap: distance < SNAP_ZONES.MAGNETIC,
            priority: distanceFromObject > 200 ? GuidePriority.DISTANT : priority,
            guideType,
            sourceObject: targetObj,
          }
          guides.push({
            ...guide,
            id: generateGuideId(guide, targetObj),
          } as AlignmentGuide)
        }
      })

      // Horizontal guides (top, center, bottom alignment)
      const horizontalAlignments: Array<{ objKey: keyof typeof objPoints; targetKey: keyof typeof targetPoints; priority: GuidePriority; guideType: 'edge' | 'center' }> = [
        { objKey: 'top', targetKey: 'top', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'top', targetKey: 'bottom', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'bottom', targetKey: 'top', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'bottom', targetKey: 'bottom', priority: GuidePriority.SIBLING_EDGE, guideType: 'edge' },
        { objKey: 'centerY', targetKey: 'centerY', priority: GuidePriority.SIBLING_CENTER, guideType: 'center' },
      ]

      horizontalAlignments.forEach(({ objKey, targetKey, priority, guideType }) => {
        const distance = Math.abs(objPoints[objKey] - targetPoints[targetKey])
        if (distance <= threshold) {
          const guide: Partial<AlignmentGuide> = {
            type: 'horizontal',
            position: targetPoints[targetKey],
            start: Math.min(bounds.left, targetBounds.left),
            end: Math.max(bounds.left + bounds.width, targetBounds.left + targetBounds.width),
            distance,
            distanceFromObject,
            isHardSnap: distance < SNAP_ZONES.MAGNETIC,
            priority: distanceFromObject > 200 ? GuidePriority.DISTANT : priority,
            guideType,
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
   * Detect smart spacing patterns (equal gaps between 3+ objects)
   */
  detectSmartSpacing(
    obj: FabricObject,
    nearbyObjects: FabricObject[],
    threshold: number = SNAP_ZONES.PREVIEW,
  ): AlignmentGuide[] {
    const guides: AlignmentGuide[] = []
    const bounds = obj.getBoundingRect()

    if (nearbyObjects.length < 2) return guides // Need at least 2 objects to form a pattern

    // Sort objects horizontally
    const sortedH = [...nearbyObjects].sort((a, b) => {
      const aCenter = a.getBoundingRect().left + a.getBoundingRect().width / 2
      const bCenter = b.getBoundingRect().left + b.getBoundingRect().width / 2
      return aCenter - bCenter
    })

    // Check horizontal spacing patterns
    for (let i = 0; i < sortedH.length - 1; i++) {
      const obj1Bounds = sortedH[i].getBoundingRect()
      const obj2Bounds = sortedH[i + 1].getBoundingRect()
      const spacing = obj2Bounds.left - (obj1Bounds.left + obj1Bounds.width)

      // Check if moving object can complete the pattern
      const leftPos = obj1Bounds.left + obj1Bounds.width + spacing
      const distanceFromLeft = Math.abs(bounds.left - leftPos)

      if (distanceFromLeft <= threshold && spacing > 0) {
        const guide: Partial<AlignmentGuide> = {
          type: 'vertical',
          position: leftPos,
          start: Math.min(bounds.top, obj1Bounds.top, obj2Bounds.top),
          end: Math.max(bounds.top + bounds.height, obj1Bounds.top + obj1Bounds.height, obj2Bounds.top + obj2Bounds.height),
          distance: distanceFromLeft,
          distanceFromObject: 0,
          isHardSnap: distanceFromLeft < SNAP_ZONES.MAGNETIC,
          priority: GuidePriority.SIBLING_CENTER,
          guideType: 'spacing',
        }
        guides.push({
          ...guide,
          id: generateGuideId(guide),
        } as AlignmentGuide)
      }
    }

    // Sort objects vertically
    const sortedV = [...nearbyObjects].sort((a, b) => {
      const aCenter = a.getBoundingRect().top + a.getBoundingRect().height / 2
      const bCenter = b.getBoundingRect().top + b.getBoundingRect().height / 2
      return aCenter - bCenter
    })

    // Check vertical spacing patterns
    for (let i = 0; i < sortedV.length - 1; i++) {
      const obj1Bounds = sortedV[i].getBoundingRect()
      const obj2Bounds = sortedV[i + 1].getBoundingRect()
      const spacing = obj2Bounds.top - (obj1Bounds.top + obj1Bounds.height)

      // Check if moving object can complete the pattern
      const topPos = obj1Bounds.top + obj1Bounds.height + spacing
      const distanceFromTop = Math.abs(bounds.top - topPos)

      if (distanceFromTop <= threshold && spacing > 0) {
        const guide: Partial<AlignmentGuide> = {
          type: 'horizontal',
          position: topPos,
          start: Math.min(bounds.left, obj1Bounds.left, obj2Bounds.left),
          end: Math.max(bounds.left + bounds.width, obj1Bounds.left + obj1Bounds.width, obj2Bounds.left + obj2Bounds.width),
          distance: distanceFromTop,
          distanceFromObject: 0,
          isHardSnap: distanceFromTop < SNAP_ZONES.MAGNETIC,
          priority: GuidePriority.SIBLING_CENTER,
          guideType: 'spacing',
        }
        guides.push({
          ...guide,
          id: generateGuideId(guide),
        } as AlignmentGuide)
      }
    }

    return guides
  }

  /**
   * Filter, merge, and prioritize guides
   */
  filterAndPrioritize(guides: AlignmentGuide[]): AlignmentGuide[] {
    if (guides.length === 0) return guides

    // Sort by priority
    const sorted = [...guides].sort(compareGuidePriority)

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
