import type { AlignmentGuide, SVGLineData } from './types'
import { GUIDE_COLORS, GUIDE_STYLES, GuidePriority } from './constants'

/**
 * Converts alignment guides to SVG rendering data
 * Simplified - no animations, instant appearance/disappearance
 */
export class AnimationManager {
  /**
   * Convert guides to SVG line data for rendering
   */
  updateGuides(guides: AlignmentGuide[]): SVGLineData[] {
    return guides.map((guide) => {
      // Determine color and dash pattern based on guide type and snap state
      let color: string
      let strokeDasharray: string | undefined

      // Canvas guides have priority colors
      if (guide.priority === GuidePriority.CANVAS_CENTER) {
        color = GUIDE_COLORS.canvasCenter
      } else if (guide.priority === GuidePriority.CANVAS_EDGE) {
        color = GUIDE_COLORS.canvasEdge
      } else if (guide.isHardSnap) {
        // Hard snap: solid line, bright color
        color = GUIDE_COLORS.hardSnap
      } else {
        // Preview: dashed line, lighter color
        color = GUIDE_COLORS.preview
        strokeDasharray = '4 4' // Dashed pattern for preview
      }

      // Consistent stroke width for all guides
      const strokeWidth = 1.5

      // Convert guide to SVG line
      return guide.type === 'vertical'
        ? {
            x1: guide.position,
            y1: guide.start,
            x2: guide.position,
            y2: guide.end,
            color,
            strokeWidth,
            strokeDasharray,
            className: '',
          }
        : {
            x1: guide.start,
            y1: guide.position,
            x2: guide.end,
            y2: guide.position,
            color,
            strokeWidth,
            strokeDasharray,
            className: '',
          }
    })
  }

  /**
   * Clear all guides (returns empty array for instant removal)
   */
  clearGuides(): SVGLineData[] {
    return []
  }
}
