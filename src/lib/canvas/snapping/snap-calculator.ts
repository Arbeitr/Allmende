import type { Object as FabricObject } from 'fabric'
import type { AlignmentGuide, SnapResult, SnapConfig, SnapLockState } from './types'
import { SNAP_ZONES, SNAP_LOCK, SIGNIFICANT_SNAP_PRIORITIES, compareGuidePriority, DEBUG } from './constants'

/**
 * Calculates snap positions with smooth interpolation and temporal resistance
 */
export class SnapCalculator {
  private lockState: SnapLockState = {
    lockedGuides: {},
    lockTimestamp: 0,
    lockStrength: 0,
  }

  constructor(private config: SnapConfig) {}

  /**
   * Calculate snapped position for an object based on detected guides
   * Includes snap lock with temporal resistance for better UX
   */
  calculateSnapPosition(obj: FabricObject, guides: AlignmentGuide[]): SnapResult | null {
    if (guides.length === 0) {
      // Clear lock when no guides available
      this.lockState.lockedGuides = {}
      this.lockState.lockStrength = 0
      return null
    }

    const bounds = obj.getBoundingRect()
    const objCenterX = bounds.left + bounds.width / 2
    const objCenterY = bounds.top + bounds.height / 2
    const now = performance.now()

    // Calculate lock strength based on elapsed time
    const timeSinceLock = now - this.lockState.lockTimestamp
    let lockStrength = 0
    if (this.config.enableSnapLock && this.config.snapLockDuration && this.config.snapLockDecay) {
      const totalLockDuration = this.config.snapLockDuration + this.config.snapLockDecay
      if (timeSinceLock < totalLockDuration) {
        if (timeSinceLock < this.config.snapLockDuration) {
          // Full lock during DURATION period
          lockStrength = 1.0
          DEBUG.log('lock', `🔒 FULL LOCK (${timeSinceLock.toFixed(0)}ms / ${this.config.snapLockDuration}ms)`, {
            strength: lockStrength,
            lockedGuides: this.lockState.lockedGuides,
          })
        } else {
          // Linear decay during DECAY period
          const decayProgress = (timeSinceLock - this.config.snapLockDuration) / this.config.snapLockDecay
          lockStrength = 1.0 - decayProgress
          DEBUG.log('lock', `📉 DECAYING (${(lockStrength * 100).toFixed(0)}% strength)`, {
            timeSinceLock: timeSinceLock.toFixed(0),
            decayProgress: (decayProgress * 100).toFixed(0) + '%',
          })
        }
      }
    }
    this.lockState.lockStrength = lockStrength

    // Filter guides within appropriate distance (with hysteresis for locked guides)
    const activeGuides = guides.filter((g) => {
      const isLocked = 
        (g.type === 'vertical' && this.lockState.lockedGuides.vertical?.id === g.id) ||
        (g.type === 'horizontal' && this.lockState.lockedGuides.horizontal?.id === g.id)
      
      // Locked guides use BREAK threshold (hysteresis)
      const threshold = isLocked ? SNAP_ZONES.BREAK : SNAP_ZONES.PREVIEW
      
      if (isLocked) {
        DEBUG.log('lock', `🔗 Using BREAK threshold (${SNAP_ZONES.BREAK}px) for locked guide`, {
          guideType: g.type,
          distance: g.distance.toFixed(1),
          threshold,
        })
      }
      
      return g.distance < threshold
    })

    if (activeGuides.length === 0) {
      // All snaps broken - clear lock state
      if (this.lockState.lockedGuides.vertical || this.lockState.lockedGuides.horizontal) {
        DEBUG.log('lock', `💥 LOCK BROKEN - no active guides`)
      }
      this.lockState.lockedGuides = {}
      this.lockState.lockStrength = 0
      return null
    }

    // Sort by priority and get best guides for each axis
    const sortedGuides = [...activeGuides].sort(compareGuidePriority)
    const bestVertical = sortedGuides.find((g) => g.type === 'vertical')
    const bestHorizontal = sortedGuides.find((g) => g.type === 'horizontal')

    if (!bestVertical && !bestHorizontal) {
      this.lockState.lockedGuides = {}
      this.lockState.lockStrength = 0
      return null
    }

    // Calculate snapped position with ease interpolation and lock resistance
    let snappedLeft = bounds.left
    let snappedTop = bounds.top
    const appliedGuides: AlignmentGuide[] = []
    let isSignificant = false
    let hasNewLock = false

    if (bestVertical) {
      const snapTarget = bestVertical.position
      const currentX = objCenterX
      const distance = bestVertical.distance
      const isLocked = this.lockState.lockedGuides.vertical?.id === bestVertical.id

      // Check if entering magnetic zone (for new locks)
      const isInMagneticZone = distance < SNAP_ZONES.MAGNETIC

      // Apply lock resistance to snap strength
      let effectiveSnapStrength = this.config.snapStrength
      if (this.config.enableSnapLock && isLocked && lockStrength > 0) {
        // Locked snaps are stronger (harder to break)
        effectiveSnapStrength *= SNAP_LOCK.RESISTANCE
        DEBUG.log('lock', `💪 RESISTANCE APPLIED (vertical)`, {
          baseStrength: this.config.snapStrength,
          effectiveStrength: effectiveSnapStrength,
          multiplier: SNAP_LOCK.RESISTANCE,
          lockStrength: (lockStrength * 100).toFixed(0) + '%',
        })
      }

      // Apply smooth ease-out interpolation across the entire preview zone
      const normalizedDistance = distance / SNAP_ZONES.PREVIEW
      // Cubic ease-out: 1 - (1-t)^3 for smooth deceleration
      const easeValue = 1 - Math.pow(normalizedDistance, 3)
      const easeFactor = effectiveSnapStrength * easeValue
      const clampedEase = Math.max(0, Math.min(1, easeFactor))

      // Apply gentle interpolation to prevent jumps
      const delta = (snapTarget - currentX) * clampedEase
      // Add damping threshold to prevent micro-adjustments
      if (Math.abs(delta) > 0.5) {
        snappedLeft = bounds.left + delta
        
        // Mark guide as locked if applicable
        const guideWithLockState = {
          ...bestVertical,
          isLocked: isLocked && lockStrength > 0,
        }
        appliedGuides.push(guideWithLockState)

        if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestVertical.priority)) {
          isSignificant = true
        }

        // Track lock engagement
        if (this.config.enableSnapLock && isInMagneticZone && !isLocked) {
          this.lockState.lockedGuides.vertical = bestVertical
          hasNewLock = true
          DEBUG.log('lock', `🔐 NEW LOCK ENGAGED (vertical)`, {
            position: bestVertical.position.toFixed(1),
            distance: distance.toFixed(1),
            magneticZone: SNAP_ZONES.MAGNETIC,
          })
        }
      }
    } else {
      // Vertical snap broken
      if (this.lockState.lockedGuides.vertical) {
        DEBUG.log('lock', `❌ Vertical lock cleared`)
      }
      this.lockState.lockedGuides.vertical = undefined
    }

    if (bestHorizontal) {
      const snapTarget = bestHorizontal.position
      const currentY = objCenterY
      const distance = bestHorizontal.distance
      const isLocked = this.lockState.lockedGuides.horizontal?.id === bestHorizontal.id

      // Check if entering magnetic zone (for new locks)
      const isInMagneticZone = distance < SNAP_ZONES.MAGNETIC

      // Apply lock resistance to snap strength
      let effectiveSnapStrength = this.config.snapStrength
      if (this.config.enableSnapLock && isLocked && lockStrength > 0) {
        // Locked snaps are stronger (harder to break)
        effectiveSnapStrength *= SNAP_LOCK.RESISTANCE
        DEBUG.log('lock', `💪 RESISTANCE APPLIED (horizontal)`, {
          baseStrength: this.config.snapStrength,
          effectiveStrength: effectiveSnapStrength,
          multiplier: SNAP_LOCK.RESISTANCE,
          lockStrength: (lockStrength * 100).toFixed(0) + '%',
        })
      }

      // Apply smooth ease-out interpolation across the entire preview zone
      const normalizedDistance = distance / SNAP_ZONES.PREVIEW
      // Cubic ease-out: 1 - (1-t)^3 for smooth deceleration
      const easeValue = 1 - Math.pow(normalizedDistance, 3)
      const easeFactor = effectiveSnapStrength * easeValue
      const clampedEase = Math.max(0, Math.min(1, easeFactor))

      // Apply gentle interpolation to prevent jumps
      const delta = (snapTarget - currentY) * clampedEase
      // Add damping threshold to prevent micro-adjustments
      if (Math.abs(delta) > 0.5) {
        snappedTop = bounds.top + delta
        
        // Mark guide as locked if applicable
        const guideWithLockState = {
          ...bestHorizontal,
          isLocked: isLocked && lockStrength > 0,
        }
        appliedGuides.push(guideWithLockState)

        if (SIGNIFICANT_SNAP_PRIORITIES.includes(bestHorizontal.priority)) {
          isSignificant = true
        }

        // Track lock engagement
        if (this.config.enableSnapLock && isInMagneticZone && !isLocked) {
          this.lockState.lockedGuides.horizontal = bestHorizontal
          hasNewLock = true
          DEBUG.log('lock', `🔐 NEW LOCK ENGAGED (horizontal)`, {
            position: bestHorizontal.position.toFixed(1),
            distance: distance.toFixed(1),
            magneticZone: SNAP_ZONES.MAGNETIC,
          })
        }
      }
    } else {
      // Horizontal snap broken
      if (this.lockState.lockedGuides.horizontal) {
        DEBUG.log('lock', `❌ Horizontal lock cleared`)
      }
      this.lockState.lockedGuides.horizontal = undefined
    }

    // Update lock timestamp when new lock is established
    if (hasNewLock) {
      this.lockState.lockTimestamp = now
      DEBUG.log('lock', `⏱️ Lock timestamp updated`, { timestamp: now.toFixed(0) })
    }

    return {
      position: {
        left: snappedLeft,
        top: snappedTop,
      },
      appliedGuides,
      isSignificant,
      isLocked: lockStrength > 0 && (this.lockState.lockedGuides.vertical !== undefined || this.lockState.lockedGuides.horizontal !== undefined),
    }
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<SnapConfig>): void {
    this.config = { ...this.config, ...config }
  }
}
