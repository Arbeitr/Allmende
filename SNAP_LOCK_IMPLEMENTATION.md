# Snap Lock Implementation

## Overview

Implemented Figma-style snap locking with temporal resistance for the template builder's snapping system. This prevents "snap hunting" where elements accidentally break snap alignment during fine adjustments.

## Features

### 1. **Hysteresis-Based Snap Engagement**
- **Engage Distance**: 15px (MAGNETIC zone)
- **Break Distance**: 25px (BREAK zone)
- **Ratio**: 1.67x harder to break than to engage
- Prevents accidental snap breaking when dragging near snap boundary

### 2. **Temporal Resistance**
- **Full Lock Duration**: 150ms after snap engagement
- **Decay Period**: Additional 150ms linear fade
- **Total Lock Duration**: 300ms
- **Resistance Multiplier**: 2.0x snap strength when locked

### 3. **Visual Feedback**
- Locked guides show brighter colors (#FF3366 for hard snaps, #00D4FF for regular)
- Thicker stroke width (2.5px vs 2px)
- Continuous pulse animation (`guide-locked-pulse`) with glow effect
- Distinguishable from regular hard snap pulse

### 4. **Independent Axis Locking**
- Vertical and horizontal snaps lock independently
- Each axis tracks its own lock state
- Allows one axis to remain locked while the other breaks

## Implementation Details

### Types Added (`src/lib/canvas/snapping/types.ts`)

```typescript
export interface SnapLockState {
  lockedGuides: {
    vertical?: AlignmentGuide
    horizontal?: AlignmentGuide
  }
  lockTimestamp: number
  lockStrength: number
}

export interface AlignmentGuide {
  id: string  // Added for lock comparison
  isLocked?: boolean  // Added for visual feedback
  // ... existing properties
}

export interface SnapConfig {
  enableSnapLock?: boolean
  snapLockDuration?: number
  snapLockDecay?: number
  snapBreakMultiplier?: number
  // ... existing properties
}

export interface SnapResult {
  isLocked?: boolean
  // ... existing properties
}
```

### Constants Added (`src/lib/canvas/snapping/constants.ts`)

```typescript
export const SNAP_ZONES = {
  PREVIEW: 25,
  MAGNETIC: 15,  // Engage threshold
  BREAK: 25,     // Break threshold (hysteresis)
  NEAR_MISS: 40,
  GUIDE_MERGE_THRESHOLD: 3,
}

export const SNAP_LOCK = {
  DURATION: 150,        // Full lock period (ms)
  DECAY: 150,           // Decay fade period (ms)
  BREAK_MULTIPLIER: 1.67,  // Hysteresis ratio
  RESISTANCE: 2.0,      // Resistance multiplier
}
```

### Core Logic (`src/lib/canvas/snapping/snap-calculator.ts`)

#### Lock State Management
- Private `lockState` property tracks locked guides per axis
- `lockTimestamp` records when snap was engaged
- `lockStrength` calculated based on elapsed time (0-1 range)

#### Hysteresis Implementation
```typescript
const threshold = isLocked ? SNAP_ZONES.BREAK : SNAP_ZONES.PREVIEW
```
- Locked guides use 25px break distance
- New guides use 15px magnetic distance
- Creates spatial hysteresis effect

#### Temporal Resistance
```typescript
if (this.config.enableSnapLock && this.config.snapLockDuration && this.config.snapLockDecay) {
  const totalLockDuration = this.config.snapLockDuration + this.config.snapLockDecay
  if (timeSinceLock < totalLockDuration) {
    if (timeSinceLock < this.config.snapLockDuration) {
      lockStrength = 1.0  // Full lock
    } else {
      const decayProgress = (timeSinceLock - this.config.snapLockDuration) / this.config.snapLockDecay
      lockStrength = 1.0 - decayProgress  // Linear decay
    }
  }
}
```

#### Resistance Application
```typescript
let effectiveSnapStrength = this.config.snapStrength
if (this.config.enableSnapLock && isLocked && lockStrength > 0) {
  effectiveSnapStrength *= SNAP_LOCK.RESISTANCE  // 2x stronger
}
```

### Visual Feedback (`src/lib/canvas/snapping/animation-manager.ts`)

```typescript
if (guide.isLocked) {
  color = guide.isHardSnap ? '#FF3366' : '#00D4FF'
  strokeWidth = 2.5
  className += ' guide-locked-pulse'
}
```

### CSS Animations (`src/app/(frontend)/globals.css`)

```css
@keyframes guide-locked-pulse {
  0%, 100% {
    filter: drop-shadow(0 0 3px rgba(0, 212, 255, 0.4)) brightness(1.2);
  }
  50% {
    filter: drop-shadow(0 0 6px rgba(0, 212, 255, 0.7)) brightness(1.4);
  }
}

.guide-locked-pulse {
  animation: guide-locked-pulse 400ms ease-in-out infinite;
}
```

## Configuration

Enable snap lock in BuilderCanvas:

```typescript
const manager = new SnapManager(fabricCanvas, {
  enabled: true,
  snapStrength: 0.35,
  enableSnapLock: true,
  snapLockDuration: 150,
  snapLockDecay: 150,
  snapBreakMultiplier: 1.67,
})
```

## Behavior

### Snap Engagement
1. Element enters magnetic zone (15px from guide)
2. Snap engages with cubic ease-out interpolation
3. Lock timestamp recorded
4. Guide marked as locked

### During Lock Period (0-150ms)
- Full 2x resistance applied to snap strength
- Guide shows bright color + pulse animation
- Requires 25px movement to break (vs 15px to engage)

### During Decay Period (150-300ms)
- Resistance linearly decreases from 2x to 1x
- Visual feedback gradually fades
- Break threshold remains at 25px

### After Lock Expires (>300ms)
- Normal snap behavior resumes
- Engage/break threshold returns to 15px
- Standard visual feedback

## Testing

1. **Engage Snap**: Drag element within 15px of alignment guide
2. **Verify Lock**: Guide should show bright color + pulse animation
3. **Test Resistance**: Try to drag away - should feel "sticky" for 150ms
4. **Test Hysteresis**: Requires ~25px movement to break snap
5. **Test Decay**: After 150ms, resistance should gradually decrease
6. **Independent Axes**: Horizontal/vertical snaps lock separately

## Benefits

- **Prevents Accidental Breaks**: Spatial + temporal resistance
- **Professional Feel**: Matches Figma's snapping behavior
- **Reduced Frustration**: No more "snap hunting"
- **Visual Clarity**: Locked state clearly communicated
- **Non-Intrusive**: 300ms total lock is fast enough to feel natural

## Future Enhancements

- [ ] Make lock duration configurable via UI settings
- [ ] Add audio feedback for snap lock/unlock
- [ ] Keyboard modifier to temporarily disable locks
- [ ] Lock strength visualization in debug panel
- [ ] Analytics tracking of snap engagement patterns
