# Snapping System - Debug Guide

## Overview
The snapping system includes comprehensive debugging tools with color-coded console logging, performance metrics, and a visual debug panel.

## Enabling Debug Mode

### Automatic (Development)
Debug mode is automatically enabled in development:
```typescript
const manager = new SnapManager(canvas, {
  // ... other config
  debug: process.env.NODE_ENV === 'development',
})
```

### Manual Toggle
Use the debug panel button in the bottom-right corner:
- **🔍 Debug button** - Click to toggle debug logging on/off
- Available only in development mode

### Programmatic
```typescript
import { DEBUG } from '@/lib/canvas/snapping'

// Enable debugging
DEBUG.setEnabled(true)

// Disable debugging
DEBUG.setEnabled(false)
```

## Debug Features

### 1. Color-Coded Console Logging

Open Chrome DevTools Console to see categorized logs:

#### **MANAGER** (Magenta #FF007F)
Lifecycle events and configuration changes:
```
[MANAGER] 🎯 Drag started
[MANAGER] SnapManager initialized { canvasSize: '800x600', config: {...} }
[MANAGER] ✅ Drag ended
```

#### **DETECT** (Cyan #00D4FF)
Guide detection algorithms:
```
[DETECT] Canvas guides: 2 [{type: 'vertical', priority: 0}, ...]
[DETECT] Object guides: 12 (from 8 nearby)
[DETECT] Final: 5/14 guides
```

#### **SNAP** (Green #00FF88)
Snap position calculations:
```
[SNAP] ⚡ SIGNIFICANT snap (2.5, 0)
[SNAP] → subtle snap (0.8, 1.2)
```

#### **SPATIAL** (Orange #FFB800)
Spatial index operations:
```
[SPATIAL] Rebuilt index with 23 objects
[SPATIAL] Cache HIT for 425,300,200 { objects: 8, age: '12ms' }
[SPATIAL] Cache EXPIRED for 400,250,200 { age: '18ms' }
```

### 2. Performance Timing

Automatic timing for critical operations:
```
⏱️ rebuildIndex: 3.245ms
⏱️ detectGuides: 1.823ms
⏱️ applySnap: 0.412ms
```

### 3. Debug Panel UI

Located in **bottom-right corner** (development only):

**Indicators**:
- **Cache stats**: `Cache: 45/100` - Current cache entries
- **Utilization**: `45%` - Cache usage percentage

**Legend**:
- Color-coded explanation of console log categories
- Quick reference for understanding logs

### 4. Spatial Index Cache Stats

Real-time monitoring of quadtree cache:
```typescript
const stats = snapManager.spatialIndex.getCacheStats()
// {
//   size: 45,
//   maxSize: 100,
//   utilization: '45%'
// }
```

## Debug Utilities

### Available Methods

```typescript
import { DEBUG } from '@/lib/canvas/snapping'

// Basic logging
DEBUG.log('category', 'message', optionalData)

// Performance timing
DEBUG.time('operation-name')
DEBUG.timeEnd('operation-name')

// Data tables (console.table)
DEBUG.table([
  { type: 'vertical', priority: 0, distance: 3.2 },
  { type: 'horizontal', priority: 1, distance: 5.8 },
])

// Grouped logging
DEBUG.group('Guide Detection')
DEBUG.log('detect', 'Canvas guides: 2')
DEBUG.log('detect', 'Object guides: 12')
DEBUG.groupEnd()

// Enable/disable
DEBUG.setEnabled(true)
DEBUG.setEnabled(false)
```

### Categories
- `manager` - SnapManager lifecycle
- `detect` - Guide detection
- `snap` - Snap calculations
- `spatial` - Spatial index operations
- `anim` - Animation management
- `perf` - Performance metrics

## Common Debug Scenarios

### 1. Why isn't snapping working?
```javascript
// Check if SnapManager is initialized
console.log('SnapManager:', snapManager)

// Enable debug to see if guides are detected
DEBUG.setEnabled(true)
// Drag an object and check console for [DETECT] logs
```

### 2. Performance issues (frame drops)
```javascript
// Look for timing logs in console
// ⏱️ detectGuides should be <5ms
// ⏱️ applySnap should be <1ms
// ⏱️ rebuildIndex should be <10ms

// Check cache hit rate in debug panel
// Should be >80% for good performance
```

### 3. Guide not appearing
```javascript
// Enable debug and drag object
// Check [DETECT] logs for guide detection
// Look for Final: X guides message
// If <5 guides, check priority and distance values
```

### 4. Snap feels wrong
```javascript
// Check [SNAP] logs for delta values
// ⚡ SIGNIFICANT snap should only appear for priority 0-1
// → subtle snap is for lower priority guides

// Verify config:
console.log(snapManager.config)
// snapStrength: 0.35 (lower = softer snap)
// previewDistance: 12 (guide preview threshold)
// magneticDistance: 5 (hard snap threshold)
```

### 5. Cache not working
```javascript
// Check spatial index cache stats
const stats = snapManager.spatialIndex.getCacheStats()
console.log(stats)

// Look for Cache EXPIRED messages
// TTL is 16ms (1 frame @ 60fps)

// Check for Cache HIT vs Cache MISS ratio
// >80% hit rate is healthy
```

## Performance Benchmarks

### Target Metrics (60fps = 16ms frame budget)
| Operation | Target | Acceptable | Critical |
|-----------|--------|------------|----------|
| detectGuides | <5ms | <8ms | >10ms |
| applySnap | <1ms | <2ms | >5ms |
| rebuildIndex | <10ms | <20ms | >50ms |
| Spatial query | <2ms | <5ms | >10ms |

### How to Measure
1. Enable debug mode
2. Open Chrome DevTools > Performance tab
3. Click Record
4. Drag object around canvas
5. Stop recording
6. Check timing for `detectGuides`, `applySnap` in timeline

## Debug Output Examples

### Successful Snap to Canvas Center
```
[MANAGER] 🎯 Drag started
[DETECT] Canvas guides: 2 [
  {type: 'vertical', priority: 0, position: 400},
  {type: 'horizontal', priority: 0, position: 300}
]
[DETECT] Object guides: 0 (from 0 nearby)
[DETECT] Final: 2 guides [{type: 'vertical', priority: 0, dist: '3px'}, ...]
⏱️ detectGuides: 1.234ms
[SNAP] ⚡ SIGNIFICANT snap (3.2, 2.8)
⏱️ applySnap: 0.345ms
[MANAGER] ✅ Drag ended
```

### Object Alignment
```
[DETECT] Canvas guides: 0
[DETECT] Object guides: 8 (from 4 nearby)
[DETECT] Final: 5/8 guides
⏱️ detectGuides: 2.456ms
[SNAP] → subtle snap (1.5, 0)
⏱️ applySnap: 0.278ms
```

### Cache Hit
```
[SPATIAL] Cache HIT for 450,325,200 { objects: 6, age: '8ms' }
```

### Cache Miss + Rebuild
```
[SPATIAL] Rebuilt index with 35 objects
⏱️ rebuildIndex: 5.123ms
```

## Troubleshooting

### No debug output
- Check: `DEBUG.enabled` should be `true`
- Check: DevTools Console open
- Check: Not in production build (`NODE_ENV !== 'production'`)

### Debug panel not visible
- Check: `process.env.NODE_ENV === 'development'`
- Check: `snapManager` is initialized
- Check: Component is mounted

### Performance warnings
If timing exceeds targets:
1. **detectGuides slow**: Too many objects? Check spatial index
2. **applySnap slow**: Complex calculation? Check guide count
3. **rebuildIndex slow**: Too many objects (>200)? Debounce more

### Memory leaks
Monitor cache size in debug panel:
- Should not exceed 100 entries
- Should clear on canvas clear
- LRU eviction should prevent unbounded growth

## Best Practices

1. **Enable debug only in development** - Logs have performance overhead
2. **Use timing logs** - Identify performance bottlenecks
3. **Monitor cache hit rate** - Should be >80% for optimal performance
4. **Check guide prioritization** - Ensure canvas center (priority 0) always wins
5. **Verify snap significance** - ⚡ only for priority 0-1

## Advanced Debugging

### Custom Debug Points
Add your own debug logs:
```typescript
import { DEBUG } from '@/lib/canvas/snapping'

// In your code
DEBUG.time('custom-operation')
// ... your code
DEBUG.log('perf', 'Custom metric', { value: 123 })
DEBUG.timeEnd('custom-operation')
```

### Conditional Debugging
```typescript
// Debug specific scenarios
if (guides.length > 10) {
  DEBUG.log('detect', 'Too many guides!', guides)
  DEBUG.table(guides)
}
```

### Performance Profiling
```typescript
// Profile a sequence
DEBUG.time('full-snap-cycle')
DEBUG.time('detect')
const guides = snapManager.detectGuides(obj)
DEBUG.timeEnd('detect')

DEBUG.time('apply')
const result = snapManager.applySnap(obj, guides)
DEBUG.timeEnd('apply')
DEBUG.timeEnd('full-snap-cycle')
```

## Keyboard Shortcuts

While debugging:
- **Shift + Drag**: Disable snapping (test free movement)
- **Ctrl + Drag**: Grid-only snap (isolate grid behavior)
- **F12**: Open DevTools Console

## Related Files

- `src/lib/canvas/snapping/constants.ts` - DEBUG utilities
- `src/lib/canvas/snapping/index.ts` - SnapManager with debug calls
- `src/components/template-builder/SnappingDebugPanel.tsx` - UI component
- `src/components/template-builder/BuilderCanvas.tsx` - Debug integration

## Resources

- Chrome DevTools: https://developer.chrome.com/docs/devtools/
- Performance API: https://developer.mozilla.org/en-US/docs/Web/API/Performance
- Console API: https://developer.mozilla.org/en-US/docs/Web/API/Console
