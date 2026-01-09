import type { AlignmentGuide } from './types'
import { GuidePriority } from './types'

// Re-export GuidePriority for use in other modules
export { GuidePriority }

/**
 * Figma-style guide colors (magenta theme with WCAG AAA compliance)
 */
export const GUIDE_COLORS = {
  /** Preview guide color (light, dashed - shows guide before snap) */
  preview: 'rgba(255, 0, 127, 0.35)',
  /** Hard snap indicator color (solid magenta - active snap) */
  hardSnap: 'rgba(255, 0, 127, 1.0)',
  /** Canvas center guide color (brighter for visibility) */
  canvasCenter: 'rgba(255, 0, 127, 0.85)',
  /** Canvas edge guide color */
  canvasEdge: 'rgba(255, 0, 127, 0.55)',
  /** Grid background color (subtle) */
  grid: 'rgba(255, 0, 127, 0.15)',
} as const

/**
 * Snap zone thresholds (pixels)
 * Optimized to match Figma industry standards
 */
export const SNAP_ZONES = {
  /** Distance where guide preview appears (Figma standard) */
  PREVIEW: 12,
  /** Distance where hard magnetic snap occurs (engage) - Figma-tight precision */
  MAGNETIC: 5,
  /** Distance required to break locked snap (hysteresis) - 4x engage distance */
  BREAK: 20,
  /** Maximum distance to detect nearby objects */
  NEAR_MISS: 40,
  /** Minimum distance between guides to merge them */
  GUIDE_MERGE_THRESHOLD: 3,
} as const

/**
 * Snap lock configuration for temporal resistance
 * Optimized for professional UX feel (Figma-like behavior)
 */
export const SNAP_LOCK = {
  /** Duration of full snap lock (100% resistance) - longer for stability */
  DURATION: 200,
  /** Duration of lock decay fade (100% → 0%) - shorter for responsiveness */
  DECAY: 100,
  /** Distance multiplier to break locked snap (2x = 30px break vs 15px engage) */
  BREAK_MULTIPLIER: 2.0,
  /** Resistance multiplier during lock (3x harder to break for strong "sticky" feel) */
  RESISTANCE: 3.0,
} as const

/**
 * Visual styles for different guide states
 */
export const GUIDE_STYLES = {
  preview: {
    strokeWidth: 1,
    opacity: 0.4,
  },
  active: {
    strokeWidth: 1.5,
    opacity: 0.65,
  },
  hardSnap: {
    strokeWidth: 2,
    opacity: 1.0,
  },
  canvasCenter: {
    strokeWidth: 2.5,
    opacity: 0.85,
  },
} as const

/**
 * Maximum number of guides to display simultaneously
 */
export const MAX_VISIBLE_GUIDES = 5

/**
 * Priority levels that trigger screen reader announcements
 * (only canvas center and canvas edge)
 */
export const SIGNIFICANT_SNAP_PRIORITIES: GuidePriority[] = [
  GuidePriority.CANVAS_CENTER,
  GuidePriority.CANVAS_EDGE,
]

/**
 * Simple priority comparison - lower priority number wins, closer distance breaks ties
 */
export function compareGuidePriority(a: AlignmentGuide, b: AlignmentGuide): number {
  // Primary: priority enum (lower = higher priority)
  if (a.priority !== b.priority) {
    return a.priority - b.priority
  }
  
  // Tie-breaker: closer guide wins
  return a.distance - b.distance
}

/**
 * Debug utilities for color-coded console logging
 */
export const DEBUG = {
  enabled: false,
  
  log(category: string, message: string, data?: any) {
    if (!this.enabled) return
    const colors: Record<string, string> = {
      manager: '#FF007F', // Magenta
      detect: '#00D4FF', // Cyan
      snap: '#00FF88', // Green
      spatial: '#FFB800', // Orange
      anim: '#B47AFF', // Purple
      perf: '#FF3D3D', // Red
      lock: '#FFD700', // Gold
    }
    const color = colors[category] || '#999999'
    console.log(
      `%c[${category.toUpperCase()}]%c ${message}`,
      `color: ${color}; font-weight: bold`,
      'color: inherit',
      data !== undefined ? data : ''
    )
  },
  
  time(label: string) {
    if (!this.enabled) return
    console.time(`⏱️ ${label}`)
  },
  
  timeEnd(label: string) {
    if (!this.enabled) return
    console.timeEnd(`⏱️ ${label}`)
  },
  
  table(data: any) {
    if (!this.enabled) return
    console.table(data)
  },
  
  group(label: string) {
    if (!this.enabled) return
    console.group(`🔍 ${label}`)
  },
  
  groupEnd() {
    if (!this.enabled) return
    console.groupEnd()
  },
  
  setEnabled(enabled: boolean) {
    this.enabled = enabled
    console.log(
      `%c🔍 Snapping Debug Mode: ${enabled ? 'ON' : 'OFF'}`,
      `color: #FF007F; font-size: 14px; font-weight: bold`
    )
  },
}
