# Template Builder Snapping System - Testing Guide

## Overview
Complete test plan for the Figma-style snapping system with visual guides, spatial indexing, and accessibility features.

## Test Environment Setup
- **Browser**: Chrome/Firefox/Safari
- **Canvas Size**: 800x600px default
- **Test Objects**: Mix of text, image, and shape elements
- **Performance Target**: <16ms frame time (60fps)

## Test Categories

### 1. Canvas Center/Edge Snap (Priority 0-1)

#### 1.1 Canvas Center Snap
- **Setup**: Place a text element near canvas center
- **Action**: Drag element toward canvas center (both horizontally and vertically)
- **Expected**:
  - Preview guide appears at 12px (rgba(255,0,127,0.25))
  - Magnetic snap at 5px (rgba(255,0,127,0.65))
  - Guide stroke-width: 2.5px
  - Screen reader announces: "Snapped to canvas center"
  - CSS animation: `guide-fade-in` (150ms)
- **Priority**: 0 (highest)

#### 1.2 Canvas Edge Snap
- **Setup**: Place element near canvas edges (left, right, top, bottom)
- **Action**: Drag element toward each edge
- **Expected**:
  - Preview guide at 12px
  - Magnetic snap at 5px
  - Guide stroke-width: 2px (rgba(255,0,127,0.55))
  - Screen reader announces: "Snapped to left edge" (or right/top/bottom)
  - CSS animation: `guide-fade-in`
- **Priority**: 1

### 2. Object Alignment Snap (Priority 2-5)

#### 2.1 Center Alignment
- **Setup**: Place two elements with centers near alignment
- **Action**: Drag one element to align centers (horizontal and vertical)
- **Expected**:
  - Preview guide at 12px (rgba(255,0,127,0.20))
  - Magnetic snap at 5px (rgba(255,0,127,0.45))
  - Guide stroke-width: 1.5px
  - Screen reader announces on FIRST snap only: "Aligned with 1 object"
  - Subsequent snaps: no announcement
- **Priority**: 2

#### 2.2 Edge Alignment
- **Setup**: Place elements with edges near alignment
- **Action**: Drag to align left/right/top/bottom edges
- **Expected**:
  - Preview guide at 12px
  - Magnetic snap at 5px
  - Guide stroke-width: 1.5px
  - Screen reader: announce only FIRST object snap per drag
- **Priority**: 3-5 (top/bottom=3, left/right=4, far=5)

### 3. Smart Spacing Detection

#### 3.1 Equal Gap Detection
- **Setup**: Place 3+ elements with equal gaps
- **Action**: Drag new element to match spacing
- **Expected**:
  - Guide shows equal spacing indicator
  - Magnetic snap maintains equal gaps
  - No screen reader announcement (priority 6 > SIGNIFICANT_SNAP_PRIORITIES)
- **Priority**: 6

### 4. Guide Limit & Prioritization

#### 4.1 Maximum 5 Guides
- **Setup**: Position element near many alignment points (10+)
- **Action**: Drag element
- **Expected**:
  - Only top 5 guides shown
  - Prioritized by: Canvas center (0) > Canvas edges (1) > Object centers (2) > etc.
  - `compareGuidePriority` with tie-breaking (canvas weight > first wins)

#### 4.2 Guide Merging
- **Setup**: Create overlapping guides (within 2px)
- **Action**: Drag element to trigger
- **Expected**:
  - Guides merged into single line
  - Highest priority color applied
  - `filterAndPrioritize` merges guides

### 5. Keyboard Modifiers

#### 5.1 Shift Key (Disable Snap)
- **Setup**: Enable snapping
- **Action**: Hold Shift + drag element
- **Expected**:
  - No guides shown
  - No snapping applied
  - Free movement only

#### 5.2 Ctrl/Cmd Key (Grid-Only Snap)
- **Setup**: Enable grid + object snapping
- **Action**: Hold Ctrl/Cmd + drag element
- **Expected**:
  - Only grid snapping active
  - Object alignment guides hidden
  - Grid pattern visible (rgba(255,0,127,0.15))

### 6. Snap Zones & Thresholds

#### 6.1 Preview Zone (12px)
- **Setup**: Snap threshold = 12px
- **Action**: Drag element 11px from guide
- **Expected**:
  - Guide visible with preview color (rgba alpha 0.20-0.25)
  - Stroke-width: 1px
  - No magnetic snap yet

#### 6.2 Magnetic Zone (5px)
- **Setup**: Snap threshold = 12px
- **Action**: Drag element <5px from guide
- **Expected**:
  - Guide color transitions to active (rgba alpha 0.45-0.65)
  - Hard snap applied with ease factor 0.35
  - CSS animation: `guide-hard-snap-pulse` (300ms)

#### 6.3 Custom Thresholds
- **Test Values**: 4px, 8px, 12px
- **Expected**: Magnetic zone scales (5px fixed), preview zone = threshold

### 7. Grid Pattern & Spacing

#### 7.1 Grid Visibility
- **Setup**: Enable grid
- **Action**: Observe canvas background
- **Expected**:
  - Fabric.js background Pattern visible
  - 4x4 tile memoized (gridSpacing * 4)
  - Color: rgba(255,0,127,0.15)
  - Stroke-width: 1px

#### 7.2 Grid Spacing Options
- **Test Values**: 8px, 16px, 24px, 32px
- **Action**: Switch grid spacing
- **Expected**:
  - Pattern updates immediately
  - Snap points aligned to grid
  - Pattern re-memoized on spacing change

#### 7.3 Grid Zoom
- **Setup**: Grid enabled, spacing 16px
- **Action**: Zoom to 50%, 100%, 200%
- **Expected**:
  - Grid pattern scales with zoom
  - Snap accuracy maintained
  - Pattern re-created on zoom change

### 8. Toggle Controls

#### 8.1 Snap Toggle
- **Action**: Toggle snap on/off
- **Expected**:
  - Snapping disabled when off
  - SnapManager config updated
  - No guides shown

#### 8.2 Grid Toggle
- **Action**: Toggle grid on/off
- **Expected**:
  - Grid pattern shown/hidden
  - Grid snapping enabled/disabled
  - Background cleared when off

### 9. Performance (Critical)

#### 9.1 Frame Time
- **Setup**: Canvas with 20+ objects
- **Action**: Drag element continuously
- **Expected**:
  - Frame time <16ms (60fps target)
  - Spatial index queries <2ms
  - LRU cache hit rate >80%
  - No dropped frames

#### 9.2 Spatial Index
- **Setup**: 50+ objects on canvas
- **Action**: Rebuild index
- **Expected**:
  - Quadtree rebuild <10ms
  - Query radius: 200px
  - Max 8 objects per node
  - Max 5 depth levels

#### 9.3 Debouncing
- **Setup**: Add/remove objects rapidly
- **Action**: Trigger rebuild events
- **Expected**:
  - Rebuild debounced (100ms)
  - Single rebuild for multiple changes
  - No redundant quadtree operations

### 10. Screen Reader Accessibility

#### 10.1 Significant Snap Announcements
- **Setup**: Drag element
- **Action**: Snap to canvas center, then canvas edge, then object
- **Expected**:
  - Canvas center (priority 0): "Snapped to canvas center"
  - Canvas edge (priority 1): "Snapped to left edge"
  - Object snap: "Aligned with 1 object" (FIRST only)
  - No announcement for subsequent object snaps

#### 10.2 ARIA Live Region
- **Setup**: Screen reader enabled
- **Action**: Drag element across canvas
- **Expected**:
  - Role: "status"
  - aria-live: "polite"
  - aria-atomic: "true"
  - 500ms debounce between announcements

#### 10.3 Reduced Announcements
- **Setup**: Drag element past many objects
- **Expected**:
  - Only priority 0-1 announced (SIGNIFICANT_SNAP_PRIORITIES)
  - First object snap announced
  - Later object snaps silent (prevent fatigue)

### 11. Undo/Redo Integration

#### 11.1 Snap Position Captured
- **Setup**: Snap element to guide
- **Action**: Undo, then Redo
- **Expected**:
  - Snapped position captured in history
  - Undo restores pre-snap position
  - Redo restores snapped position
  - isRestoringHistory flag prevents duplicate captures

#### 11.2 No Double Capture
- **Setup**: Modify element during snap
- **Action**: Check history length
- **Expected**:
  - Single history entry
  - No duplicate from snap + object:modified

### 12. Visual Feedback

#### 12.1 Guide Colors
- **Canvas Center**: rgba(255,0,127,0.65) - magenta
- **Canvas Edge**: rgba(255,0,127,0.55) - magenta
- **Object Alignment**: rgba(255,0,127,0.45) - magenta
- **Preview**: rgba(255,0,127,0.20-0.25) - magenta
- **Expected**: Consistent Figma-style magenta theme

#### 12.2 Stroke Widths
- **Canvas Center**: 2.5px
- **Hard Snap**: 2px
- **Active Snap**: 1.5px
- **Preview**: 1px
- **Expected**: Visual hierarchy clear

#### 12.3 CSS Animations
- **Fade In**: 150ms ease-out (opacity 0→1, scale 0.95→1)
- **Fade Out**: 100ms ease-in (opacity 1→0)
- **Hard Snap Pulse**: 300ms (stroke-width 2→2.3→2, drop-shadow)
- **Expected**: Smooth transitions, no jank

### 13. Edge Cases

#### 13.1 Empty Canvas
- **Setup**: No objects on canvas
- **Action**: Drag element
- **Expected**:
  - Only canvas guides shown
  - Spatial index empty
  - No errors

#### 13.2 Single Object
- **Setup**: One object on canvas
- **Action**: Drag the object
- **Expected**:
  - Canvas guides only
  - No self-alignment
  - Spatial index excludes moving object

#### 13.3 Overlapping Objects
- **Setup**: Stack multiple objects
- **Action**: Drag top object
- **Expected**:
  - All guides detected
  - Priority sorting works
  - Top 5 guides shown

#### 13.4 Very Small Objects (<10px)
- **Setup**: Create tiny element
- **Action**: Drag near guides
- **Expected**:
  - Snapping still works
  - Guide detection accurate
  - No visual glitches

### 14. Multi-Object Selection
- **Setup**: Select multiple objects (Payload allows this via Fabric.js ActiveSelection)
- **Action**: Drag group
- **Expected**:
  - Snapping works for group bounds
  - Guides shown relative to group
  - Spatial index queries group bounds

### 15. Cross-Browser Compatibility

#### 15.1 Chrome
- **Action**: Run all tests
- **Expected**: Full functionality

#### 15.2 Firefox
- **Action**: Run all tests
- **Expected**: Full functionality

#### 15.3 Safari
- **Action**: Run all tests
- **Expected**: Full functionality

### 16. Regression Tests

#### 16.1 Redo Bug (Fixed)
- **Setup**: Create object, undo, redo
- **Expected**: Redo works (no captureHistory during restore)

#### 16.2 Invisible Guides (Fixed)
- **Setup**: Enable snapping
- **Expected**: Guides visible with magenta color

## Test Execution Checklist

- [ ] Canvas center/edge snap (1.1, 1.2)
- [ ] Object alignment snap (2.1, 2.2)
- [ ] Smart spacing (3.1)
- [ ] Guide limit & prioritization (4.1, 4.2)
- [ ] Keyboard modifiers (5.1, 5.2)
- [ ] Snap zones & thresholds (6.1, 6.2, 6.3)
- [ ] Grid pattern & spacing (7.1, 7.2, 7.3)
- [ ] Toggle controls (8.1, 8.2)
- [ ] Performance <16ms (9.1, 9.2, 9.3)
- [ ] Screen reader accessibility (10.1, 10.2, 10.3)
- [ ] Undo/redo integration (11.1, 11.2)
- [ ] Visual feedback (12.1, 12.2, 12.3)
- [ ] Edge cases (13.1-13.4)
- [ ] Multi-object selection (14)
- [ ] Cross-browser (15.1-15.3)
- [ ] Regression tests (16.1, 16.2)

## Performance Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Frame time | <16ms | Chrome DevTools Performance tab |
| Spatial index rebuild | <10ms | Console.time() in rebuildIndex() |
| Guide detection | <5ms | Console.time() in detectGuides() |
| Snap calculation | <1ms | Console.time() in applySnap() |
| LRU cache hit rate | >80% | cacheStats.hits / (hits + misses) |
| Memory usage | <50MB | Chrome DevTools Memory tab |

## Bug Reporting Template

```markdown
**Test Case**: [Number and name]
**Browser**: [Chrome/Firefox/Safari] [version]
**Steps to Reproduce**:
1.
2.
3.

**Expected**: [What should happen]
**Actual**: [What actually happened]
**Screenshot**: [If applicable]
**Console Errors**: [If any]
```

## Automated Testing (Future)

### Playwright E2E Tests
```typescript
test('canvas center snap shows guide at 12px', async ({ page }) => {
  await page.goto('/template-builder/test-template-id')
  
  // Drag element near canvas center
  const element = page.locator('[data-testid="test-element"]')
  await element.dragTo(page.locator('[data-testid="canvas-center"]'), {
    targetPosition: { x: 400, y: 300 },
  })
  
  // Check guide visibility
  const guide = page.locator('svg line.guide-fade-in')
  await expect(guide).toBeVisible()
  await expect(guide).toHaveAttribute('stroke', 'rgba(255, 0, 127, 0.65)')
})
```

### Vitest Unit Tests
```typescript
describe('SnapManager', () => {
  it('detects canvas center guide', () => {
    const manager = new SnapManager(canvas, config)
    const obj = createTestObject({ left: 395, top: 295 })
    
    const guides = manager.detectGuides(obj)
    
    expect(guides).toHaveLength(2) // horizontal + vertical center
    expect(guides[0].priority).toBe(GuidePriority.CANVAS_CENTER)
    expect(guides[0].distanceFromObject).toBeLessThan(12)
  })
})
```

## Notes

- **Visual Testing**: Manual inspection required for color accuracy
- **Performance Testing**: Use Chrome DevTools > Performance > Record during drag
- **Accessibility Testing**: Use NVDA/JAWS/VoiceOver screen readers
- **Regression Testing**: Re-run after any snapping system changes
