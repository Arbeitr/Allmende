# Template System

The Brand Platform template system uses **Fabric.js 6.9.1** for interactive canvas-based editing with brand enforcement through constraints and permissions.

## Overview

Templates are reusable marketing material designs that enforce brand guidelines while allowing controlled customization. Each template defines:

- **Canvas Configuration**: Dimensions, format presets, DPI settings
- **Canvas Data**: Serialized Fabric.js scene with all visual elements
- **Editable Elements**: User-modifiable objects with granular permissions
- **Locked Elements**: Protected brand elements (logos, layouts)
- **Brand Constraints**: Enforced colors, fonts, and sizing rules
- **Component Libraries**: Reusable brand components (headers, footers, cards)

## Canvas Formats

### Preset Formats

```typescript
const formats = {
  // Social Media
  'instagram-post': { width: 1080, height: 1080, dpi: 72 },
  'instagram-story': { width: 1080, height: 1920, dpi: 72 },
  'facebook-post': { width: 1200, height: 630, dpi: 72 },
  'linkedin-post': { width: 1200, height: 627, dpi: 72 },
  'linkedin-banner': { width: 1584, height: 396, dpi: 72 },
  'twitter-post': { width: 1200, height: 675, dpi: 72 },
  'youtube-thumbnail': { width: 1280, height: 720, dpi: 72 },

  // Print
  'a4-portrait': { width: 2480, height: 3508, dpi: 300 },
  'a4-landscape': { width: 3508, height: 2480, dpi: 300 },
  'us-letter': { width: 2550, height: 3300, dpi: 300 },
  'business-card': { width: 1050, height: 600, dpi: 300 },

  // Web
  'web-banner': { width: 1920, height: 600, dpi: 72 },
  'email-header': { width: 600, height: 200, dpi: 72 },
}
```

### Custom Formats

Templates can define custom dimensions:

```typescript
{
  format: {
    width: 1920,
    height: 1080,
    preset: 'custom',
    dpi: 72
  }
}
```

## Template Builder

The admin template builder (`/templates/[id]/edit`) provides a visual interface for creating templates.

### Architecture

```
TemplateBuilderClient (orchestrator)
├── BuilderProvider (context — state management)
│   ├── BuilderToolbar (top — element creation tools)
│   ├── Left Panel (tabbed)
│   │   ├── LayersPanel (object hierarchy, drag-to-reorder)
│   │   └── ComponentsPanel (brand component library)
│   ├── BuilderCanvas (center — Fabric.js canvas + SVG overlays)
│   ├── Right Panel (mode-dependent)
│   │   ├── PropertiesPanel (Design mode — transform, appearance, text)
│   │   └── ElementConfigPanel (Configure mode — permissions, constraints)
│   ├── StatusBar (bottom — zoom, grid, snap, constraints toggle)
│   └── ExportDialog (multi-format export)
└── useCanvasHistory (undo/redo hook)
```

### Design vs Configure Mode

The builder has two modes toggled via the StatusBar:

- **Design Mode**: Visual editing — position, resize, style elements. Right panel shows `PropertiesPanel`.
- **Configure Mode**: Permission setup — mark elements editable/locked, set constraints. Right panel shows `ElementConfigPanel`. Constraint overlays visible on canvas.

### Component Files

| Component | Purpose |
|-----------|---------|
| `BuilderCanvas.tsx` | Fabric.js canvas init, keyboard shortcuts, zoom, snapping, SVG overlays (guides, constraints, sub-element highlights) |
| `BuilderContext.tsx` | Global state (canvas, selection, history, configs, save). ~50 properties/methods. |
| `BuilderToolbar.tsx` | Add shapes, text, images, SVG, components. Object manipulation (layer order, delete, duplicate). |
| `LayersPanel.tsx` | Drag-and-drop layer reorder via @dnd-kit. Group expand/collapse. Visibility/lock toggles. |
| `ComponentsPanel.tsx` | Browse/add brand components from ComponentLibraries collection. |
| `PropertiesPanel.tsx` | Transform (position, size, rotation), appearance (opacity, fill, stroke), text properties (font, size, weight, align). Recursive object search for group children. |
| `ElementConfigPanel.tsx` | Configure editable/locked elements with permissions and constraints. |
| `ExportDialog.tsx` | Multi-format export (PNG, JPEG, SVG, PDF) with DPI presets (Web 72, Print 300, HD 600). |
| `StatusBar.tsx` | Zoom, grid, snap, constraints toggle, builder mode selector, save status. |
| `TemplateWizard.tsx` | 5-step template creation flow (basics → format → brand → review → finalize). |
| `TemplateListGrid.tsx` | Template thumbnail gallery with status badges. |
| `TemplateBuilderClient.tsx` | Client-side orchestrator, layout structure, mode-dependent panels. |

### Canvas Features

- **Keyboard Shortcuts**: Ctrl+Z/Y undo/redo, Escape deselect, Arrow keys nudge with bounds checking, Delete key
- **Zoom**: Mouse wheel with Ctrl, 10–400% range, zoom slider in StatusBar
- **Grid**: Configurable spacing (1–64px), toggle in StatusBar
- **Smart Snapping**: Figma-style alignment guides with QuadTree spatial indexing
- **SVG Overlays**: Alignment guides, constraint indicators, sub-element selection highlights
- **Auto-save**: localStorage (30-second debounce + window blur save)
- **Bounds Constraining**: Objects constrained within canvas bounds during movement
- **Performance**: RAF-batched rendering, skipOffscreen optimization

### Group & Component Support

Components from the `ComponentLibraries` collection are added as Fabric.js Groups:

- **`subTargetCheck: true`**: Clicking a child inside a group detects it via `e.subTargets`
- **Sub-element selection**: Click a child in the layers panel or on canvas to select it
- **Sub-element highlight**: Blue dashed SVG rectangle rendered around selected child using `calcTransformMatrix()` for absolute positioning
- **Recursive property editing**: PropertiesPanel searches inside groups to find selected children
- **Layer hierarchy**: Groups show as expandable folders with chevron toggle in LayersPanel

**Important Fabric.js 6 notes:**
- `Group.fromObject()` returns groups with width=0, height=0. Use `util.enlivenObjects(childData)` + `new Group(children)` instead.
- Object type names are PascalCase: `Rect`, `Group`, `IText`.
- Detect groups via `'_objects' in obj && Array.isArray(obj._objects)` rather than `obj.type === 'Group'`.

## Editable Elements

Define which canvas objects users can modify:

```typescript
editableElements: [
  {
    elementId: string,          // Matches Fabric.js object.name
    elementType: 'text' | 'image' | 'shape' | 'group',
    label: string,              // User-friendly name in editor UI

    permissions: {
      canEditContent: boolean,  // Text/image replacement
      canMove: boolean,         // Position changes
      canResize: boolean,       // Size changes
      canRotate: boolean,       // Rotation
      canChangeColor: boolean,  // Color picker
      canChangeFont: boolean,   // Font selection (text only)
    },

    constraints: {
      allowedColors: ColorPalette[],    // Relationship to color-palettes
      allowedFonts: TypographySpec[],   // Relationship to typography-specs
      maxCharacters: number,            // Character limit (text only)
      minFontSize: number,              // Minimum font size
      maxFontSize: number,              // Maximum font size
      aspectRatioLocked: boolean,       // Maintain proportions (images)
    }
  }
]
```

### Element Configuration (Configure Mode)

The `ElementConfigPanel` provides:

- **Type toggle**: Mark element as `editable` or `locked`
- **Permission checkboxes**: move, resize, rotate, editText, changeColor, changeFont, delete
- **Constraint inputs**: Character limits, font size range, allowed colors/fonts
- **Lock reason**: Freetext explanation shown to users (for locked elements)

## Locked Elements

Protect brand-critical elements from modification:

```typescript
lockedElements: [
  {
    elementId: string,    // Matches Fabric.js object.name
    reason: string,       // Shown to users: "Logo position is fixed per brand guidelines"
  }
]
```

**Behavior:**
- Not selectable on canvas (`selectable: false, evented: false`)
- No visual controls (resize handles, rotation)
- Displayed with lock icon in layers panel

## Canvas History (Undo/Redo)

`CanvasHistoryManager` (`src/lib/canvas-history.ts`) provides undo/redo with smart batching:

- **Full snapshot strategy**: Captures both `canvasData` and `elementConfigs`
- **Max 50 states** (configurable)
- **Smart batching**: Debounced for drags (500ms window), immediate for discrete actions (add/remove)
- **React hook**: `useCanvasHistory()` wraps the manager for component use
- **Drag awareness**: `startDrag()`/`endDrag()` to batch drag operations

```typescript
// Key API
captureHistory(label?, immediate?)  // Record state
undo() / redo()                     // Navigate history
canUndo / canRedo                   // Boolean flags
startDrag() / endDrag()             // Drag state tracking
```

## Snapping System

Figma-style smart alignment guides implemented in `src/lib/canvas/snapping/` using a modular architecture with QuadTree spatial indexing.

### Module Structure

| File | Purpose |
|------|---------|
| `index.ts` | `SnapManager` facade — coordinates all sub-systems |
| `types.ts` | Core interfaces: `AlignmentGuide`, `SnapResult`, `SnapConfig`, `GuidePriority`, `SnapLockState` |
| `constants.ts` | Snap zones (PREVIEW 25px, MAGNETIC 15px, BREAK 25px), colors, utilities |
| `guide-detector.ts` | Detects canvas and object alignment guides |
| `snap-calculator.ts` | Snap position calculation with hysteresis-based lock |
| `spatial-index.ts` | QuadTree wrapper with LRU cache for nearby object queries |
| `animation-manager.ts` | Converts guides to SVG line data with color coding and CSS classes |
| `accessibility.ts` | Screen reader announcements for snap events |

### SnapManager API

```typescript
// Initialize
const manager = new SnapManager(fabricCanvas, {
  enabled: true,
  snapStrength: 0.35,
  previewDistance: 12,    // Guide visible, no magnetic pull (px)
  magneticDistance: 5,    // Hard snap threshold (px)
  enableSnapLock: true,
  snapLockDuration: 150,  // Full lock period (ms)
  snapLockDecay: 150,     // Decay fade period (ms)
  snapBreakMultiplier: 1.67,
  debug: process.env.NODE_ENV === 'development',
})

manager.rebuildIndex()              // Rebuild spatial index
manager.detectGuides(obj)           // Detect alignment guides
manager.applySnap(obj, guides)      // Calculate and apply snap position
manager.renderGuides(guides)        // Convert to SVGLineData[]
manager.startDrag() / endDrag()     // Lifecycle management
manager.clearGuides()               // Clear all guides
manager.updateConfig(config)        // Dynamic configuration
```

### Guide Priority System

```typescript
enum GuidePriority {
  CANVAS_CENTER = 0,    // Highest — canvas midpoint
  CANVAS_EDGE = 1,      // Canvas borders
  OBJECT_CENTER = 2,    // Sibling center alignment
  TOP_BOTTOM_EDGE = 3,
  LEFT_RIGHT_EDGE = 4,
  NEAR_ALIGNMENT = 5,
  DISTANT = 6,          // Lowest
}
```

- Maximum **5 visible guides** at a time (highest priority wins)
- Guides within **2px merged** to prevent clutter
- Canvas guides weighted over object guides (+50px effective priority)

### Snap Zones & Visual Feedback

| Zone | Distance | Color (Magenta) | Stroke |
|------|----------|-----------------|--------|
| Preview | ≤12px | rgba(255,0,127,0.20–0.25) | 1px |
| Active / Magnetic | ≤5px | rgba(255,0,127,0.45–0.65) | 1.5–2.5px |
| Canvas center | ≤5px | rgba(255,0,127,0.65) | 2.5px |

**Ease formula for magnetic snap**: `ease = 0.35 * (1 - (distance - 5) / (12 - 5))`

**CSS animations** (defined in `globals.css`):

| Class | Description |
|-------|-------------|
| `guide-fade-in` | 150ms ease-out, opacity 0→1, scale 0.95→1 |
| `guide-fade-out` | 100ms ease-in, opacity 1→0 |
| `guide-hard-snap-pulse` | 300ms pulse, stroke-width 2→2.3, drop-shadow |
| `guide-locked-pulse` | 400ms pulse, brighter color + glow for locked guides |

### Snap Lock (Figma-style)

Prevents accidental snap-breaking during fine adjustments using **hysteresis** and **temporal resistance**:

| Parameter | Value | Description |
|-----------|-------|-------------|
| Engage distance | 15px | Magnetic zone — snaps here |
| Break distance | 25px | Must move this far to break snap (1.67× hysteresis) |
| Full lock | 0–150ms | 2× snap strength, bright guide + pulse animation |
| Decay period | 150–300ms | Resistance linearly fades back to 1× |
| After lock | >300ms | Normal snap behavior resumes |

Vertical and horizontal axes lock independently. Locked guides show in bright `#FF3366` (hard) or `#00D4FF` (regular) with `guide-locked-pulse` animation.

**Configuration**:

```typescript
const manager = new SnapManager(fabricCanvas, {
  enableSnapLock: true,
  snapLockDuration: 150,
  snapLockDecay: 150,
  snapBreakMultiplier: 1.67,
})
```

### Keyboard Modifiers

| Key | Effect |
|-----|--------|
| **Shift** | Disable all snapping (free drag) |
| **Ctrl / Cmd** | Grid-only snapping (disable object alignment) |

### Spatial Index (Performance)

- **Library**: `@timohausmann/quadtree-ts@2.3.0`
- **Config**: max 8 objects per node, 5 depth levels, 200px query radius
- **LRU Cache**: 100 entries, 16ms TTL (1 frame @ 60fps), target >80% hit rate
- **Rebuild**: Debounced 100ms on object add/remove

**Performance targets**:

| Operation | Target | Acceptable |
|-----------|--------|------------|
| `detectGuides` | <5ms | <8ms |
| `applySnap` | <1ms | <2ms |
| `rebuildIndex` | <10ms | <20ms |
| Spatial query | <2ms | <5ms |

### Accessibility

- ARIA live region (`role="status"`, `aria-live="polite"`, `aria-atomic="true"`)
- 500ms debounce between announcements to prevent fatigue
- Announcements for priority 0 ("Snapped to canvas center"), priority 1 ("Snapped to left edge"), and first object snap per drag only ("Aligned with N objects")

### Debugging

Debug mode is enabled automatically in development (`NODE_ENV === 'development'`) or via the debug panel button (bottom-right corner of the builder canvas).

**Programmatic control**:

```typescript
import { DEBUG } from '@/lib/canvas/snapping'

DEBUG.setEnabled(true)
DEBUG.log('category', 'message', optionalData)
DEBUG.time('operation') / DEBUG.timeEnd('operation')
DEBUG.table([...])
DEBUG.group('...') / DEBUG.groupEnd()
```

**Log categories and colors**:

| Category | Color | Content |
|----------|-------|---------|
| `manager` | Magenta #FF007F | Lifecycle events |
| `detect` | Cyan #00D4FF | Guide detection |
| `snap` | Green #00FF88 | Snap calculations |
| `spatial` | Orange #FFB800 | Spatial index / cache |
| `anim` | — | Animation management |
| `perf` | — | Performance metrics |

**Common scenarios**:

- *Snapping not working*: Enable debug → look for `[DETECT] Final: X guides`; if 0, check config distances
- *Performance drops*: Look for `⏱️ detectGuides >5ms`; check cache hit rate in debug panel (target >80%)
- *Snap feels wrong*: Check `[SNAP]` delta values; `⚡ SIGNIFICANT` should only appear for priority 0–1

### Testing Checklist

| Area | What to verify |
|------|---------------|
| Canvas center/edge snap | Preview at 12px, magnetic at 5px, correct color + stroke |
| Object alignment | First snap announces, subsequent snaps silent |
| Guide limit | Only 5 guides visible; canvas guides win ties |
| Guide merging | Guides within 2px collapsed |
| Snap lock | Bright guide + pulse for 300ms; 25px break distance |
| Shift key | No guides, free movement |
| Ctrl/Cmd key | Grid snapping only |
| Undo/redo | Snapped position captured; no double-capture |
| Performance | <16ms frame time with 20+ objects, >80% cache hit |
| Accessibility | Correct ARIA region, debounced announcements |
| Edge cases | Empty canvas, single object, overlapping objects |

## Component Libraries

The `ComponentLibraries` collection stores reusable brand components:

```typescript
{
  name: string,               // Component name
  brand: Brands,              // Parent brand relationship
  category: 'header' | 'footer' | 'card' | 'button' | 'social' | 'custom',
  description: string,
  canvasData: JSON,            // Fabric.js Group serialization
  overridableFields: [{
    objectId: string,          // Child object ID within the group
    allowedProperties: string[], // text, fill, fontFamily, fontSize, src
  }],
  thumbnail: Media,
}
```

## Export

Multi-format export via `ExportDialog`:

| Format | DPI Presets | Features |
|--------|------------|----------|
| PNG | Web (72), Print (300), HD (600), Custom | Transparent background support |
| JPEG | Web (72), Print (300), HD (600), Custom | Quality slider (0–100%) |
| SVG | Vector | Scalable, editable |
| PDF | Print (300) | Print-ready |

## Canvas Data Structure

The `canvasData` field stores Fabric.js serialized JSON:

```json
{
  "version": "6.0.0",
  "objects": [
    {
      "type": "IText",
      "name": "headline",
      "text": "Your Headline Here",
      "left": 100,
      "top": 50,
      "fontSize": 48,
      "fontFamily": "Inter",
      "fill": "#000000"
    },
    {
      "type": "Image",
      "name": "hero-image",
      "src": "https://...",
      "left": 0,
      "top": 200,
      "scaleX": 1,
      "scaleY": 1
    }
  ],
  "background": "#ffffff"
}
```

## Template → UserCreation Flow

1. **Load Template**: Fetch template with canvas data
2. **Initialize Canvas**: Load Fabric.js with template JSON
3. **Apply Constraints**: Lock elements, limit permissions based on `editableElements`/`lockedElements`
4. **User Edits**: Allow modifications within constraints
5. **Export**: Generate output via ExportDialog (PNG, JPEG, SVG, PDF)
6. **Save**: Store modified canvas as `UserCreation` linked to source template

## Admin Preview Generation

Templates support automatic preview thumbnail generation:

- `autoGeneratePreview` checkbox (default true)
- `regeneratePreview` UI button in admin panel
- Preview auto-generated on template creation (in `beforeChange` hook)
- PNG thumbnail stored in Media collection
- Component: `src/components/admin/TemplateBuilder/`

## Key Files

- `src/collections/Templates.ts` — Template collection (status, format, canvasData, editableElements, lockedElements)
- `src/collections/ComponentLibraries.ts` — Reusable brand components
- `src/collections/UserCreations.ts` — User-saved template modifications
- `src/components/template-builder/` — All canvas editor components (13 files)
- `src/components/admin/TemplateBuilder/` — Admin preview generation (RegeneratePreviewButton)
- `src/lib/canvas-history.ts` — CanvasHistoryManager (undo/redo with smart batching)
- `src/lib/canvas/snapping/` — Smart alignment and snapping system (8 files)
- `src/lib/hooks/useCanvasHistory.ts` — React hook for canvas undo/redo

## Data Persistence

- **Auto-save**: localStorage with key `template-builder-${templateId}`, 30-second debounce + window blur save
- **API Save**: PATCH `/api/v1/templates/${id}` with canvasData + elementConfigs + status
- **Preview**: Auto-generated PNG thumbnail stored in Media collection

## Related Documentation

- [Collections](./collections.md) - Template data structure
- [API Reference](./api-reference.md) - Template endpoints
- [UI Components](./ui-components.md) - Builder components
