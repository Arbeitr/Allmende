import type { AlignmentGuide } from './types'
import { GuidePriority } from './types'

/**
 * Manages accessibility features including screen reader announcements
 * Only announces significant snaps (canvas center/edge) and first snap per drag
 */
export class AccessibilityManager {
  private liveRegion: HTMLElement | null = null
  private isDragging = false
  private hasAnnouncedThisDrag = false
  private lastAnnouncedPriority = -1
  private debounceTimer: NodeJS.Timeout | null = null

  constructor() {
    // Create ARIA live region for announcements
    if (typeof document !== 'undefined') {
      this.liveRegion = document.createElement('div')
      this.liveRegion.setAttribute('role', 'status')
      this.liveRegion.setAttribute('aria-live', 'polite')
      this.liveRegion.setAttribute('aria-atomic', 'true')
      this.liveRegion.className = 'sr-only'
      this.liveRegion.style.position = 'absolute'
      this.liveRegion.style.width = '1px'
      this.liveRegion.style.height = '1px'
      this.liveRegion.style.padding = '0'
      this.liveRegion.style.margin = '-1px'
      this.liveRegion.style.overflow = 'hidden'
      this.liveRegion.style.clip = 'rect(0, 0, 0, 0)'
      this.liveRegion.style.whiteSpace = 'nowrap'
      this.liveRegion.style.border = '0'
      document.body.appendChild(this.liveRegion)
    }
  }

  /**
   * Mark the start of a drag operation
   */
  startDrag(): void {
    this.isDragging = true
    this.hasAnnouncedThisDrag = false
    this.lastAnnouncedPriority = -1
  }

  /**
   * Mark the end of a drag operation
   */
  endDrag(): void {
    this.isDragging = false
    this.hasAnnouncedThisDrag = false
    this.lastAnnouncedPriority = -1
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
  }

  /**
   * Announce a snap to screen readers (limited to significant snaps only)
   */
  announceSnap(guide: AlignmentGuide): void {
    if (!this.liveRegion || !this.isDragging) return

    // Only announce canvas guides (priority 0-1) and first object snap per drag
    if (
      guide.priority === GuidePriority.CANVAS_CENTER ||
      guide.priority === GuidePriority.CANVAS_EDGE
    ) {
      // Canvas snaps are always announced
    } else if (!this.hasAnnouncedThisDrag) {
      // First object snap is announced
    } else {
      // Skip all other announcements
      return
    }

    // Avoid duplicate announcements of the same priority
    if (this.lastAnnouncedPriority === guide.priority) return

    // Debounce announcements
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
    }

    this.debounceTimer = setTimeout(() => {
      if (this.liveRegion) {
        const message = this.formatSnapMessage(guide)
        this.liveRegion.textContent = message
        this.hasAnnouncedThisDrag = true
        this.lastAnnouncedPriority = guide.priority
      }
    }, 500)
  }

  /**
   * Format snap message for screen readers
   */
  private formatSnapMessage(guide: AlignmentGuide): string {
    const direction = guide.type === 'vertical' ? 'horizontally' : 'vertically'

    switch (guide.priority) {
      case GuidePriority.CANVAS_CENTER:
        return `Centered on canvas ${direction}`

      case GuidePriority.CANVAS_EDGE:
        // Optionally add edge direction
        if (guide.type === 'vertical') {
          if (guide.position === 0) return 'Aligned to canvas left edge'
          return 'Aligned to canvas right edge'
        } else {
          if (guide.position === 0) return 'Aligned to canvas top edge'
          return 'Aligned to canvas bottom edge'
        }

      default:
        return `Aligned ${direction} with nearby object`
    }
  }

  /**
   * Clean up resources
   */
  dispose(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer)
      this.debounceTimer = null
    }
    if (this.liveRegion && this.liveRegion.parentNode) {
      this.liveRegion.parentNode.removeChild(this.liveRegion)
      this.liveRegion = null
    }
  }
}
