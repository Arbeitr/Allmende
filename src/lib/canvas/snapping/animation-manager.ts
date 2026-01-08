import type { AlignmentGuide, SVGLineData } from './types'
import { GUIDE_COLORS, GUIDE_STYLES, GuidePriority } from './constants'

/**
 * Manages guide animations and SVG rendering data
 */
export class AnimationManager {
  private previousGuides: AlignmentGuide[] = []

  /**
   * Update guides and generate SVG rendering data with animations
   */
  updateGuides(newGuides: AlignmentGuide[]): SVGLineData[] {
    const svgLines: SVGLineData[] = []

    newGuides.forEach((guide) => {
      // Determine color based on guide type and snap state
      let color: string
      if (guide.isLocked) {
        // Locked guides have brighter, more prominent color
        color = guide.isHardSnap ? '#FF3366' : '#00D4FF'
      } else if (guide.priority === GuidePriority.CANVAS_CENTER) {
        color = GUIDE_COLORS.canvasCenter
      } else if (guide.priority === GuidePriority.CANVAS_EDGE) {
        color = GUIDE_COLORS.canvasEdge
      } else if (guide.isHardSnap) {
        color = GUIDE_COLORS.alignmentGuideHardSnap
      } else {
        color = GUIDE_COLORS.alignmentGuide
      }

      // Determine stroke width based on guide state
      let strokeWidth: number
      if (guide.isLocked) {
        // Locked guides are thicker for emphasis
        strokeWidth = 2.5
      } else if (guide.priority === GuidePriority.CANVAS_CENTER) {
        strokeWidth = GUIDE_STYLES.canvasCenter.strokeWidth
      } else if (guide.isHardSnap) {
        strokeWidth = GUIDE_STYLES.hardSnap.strokeWidth
      } else if (guide.distance < 8) {
        strokeWidth = GUIDE_STYLES.active.strokeWidth
      } else {
        strokeWidth = GUIDE_STYLES.preview.strokeWidth
      }

      // Check if this is a new guide (not in previous frame)
      const isNew = !this.previousGuides.some(
        (prev) =>
          prev.type === guide.type &&
          Math.abs(prev.position - guide.position) < 1,
      )

      // Determine CSS animation class
      let className = ''
      if (isNew) {
        className = 'guide-fade-in'
      }
      if (guide.isLocked) {
        className += ' guide-locked-pulse'
      } else if (guide.isHardSnap) {
        className += ' guide-hard-snap-pulse'
      }

      // Convert guide to SVG line
      const lineData: SVGLineData = guide.type === 'vertical'
        ? {
            x1: guide.position,
            y1: guide.start,
            x2: guide.position,
            y2: guide.end,
            color,
            strokeWidth,
            className: className.trim(),
          }
        : {
            x1: guide.start,
            y1: guide.position,
            x2: guide.end,
            y2: guide.position,
            color,
            strokeWidth,
            className: className.trim(),
          }

      svgLines.push(lineData)
    })

    this.previousGuides = newGuides
    return svgLines
  }

  /**
   * Clear all guides with fade-out animation
   */
  clearGuides(): SVGLineData[] {
    // Return previous guides with fade-out class for smooth exit
    const fadeOutLines = this.previousGuides.map((guide): SVGLineData => {
      const color = guide.isHardSnap
        ? GUIDE_COLORS.alignmentGuideHardSnap
        : GUIDE_COLORS.alignmentGuide

      return guide.type === 'vertical'
        ? {
            x1: guide.position,
            y1: guide.start,
            x2: guide.position,
            y2: guide.end,
            color,
            strokeWidth: guide.isHardSnap ? 2 : 1.5,
            className: 'guide-fade-out',
          }
        : {
            x1: guide.start,
            y1: guide.position,
            x2: guide.end,
            y2: guide.position,
            color,
            strokeWidth: guide.isHardSnap ? 2 : 1.5,
            className: 'guide-fade-out',
          }
    })

    this.previousGuides = []
    return fadeOutLines
  }
}
