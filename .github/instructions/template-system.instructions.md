# Template System

Related: `collections.instructions.md`, `frontend-patterns.instructions.md`, `AGENTS.md#collections`

## Overview

Templates use **Fabric.js 6.9.1** for canvas-based editing. Each template defines:
- Canvas dimensions and format presets (social, print, web, custom)
- `canvasData`: Serialized Fabric.js JSON (version 6.0.0)
- `editableElements`: User-modifiable objects with permissions/constraints
- `lockedElements`: Protected brand elements
- `elementConfigs`: Runtime element configuration map (editable/locked + permissions + constraints)

## Template Builder Components

| Component | Purpose |
|-----------|---------|
| `BuilderCanvas.tsx` | Fabric.js canvas init, keyboard shortcuts, zoom, snapping, SVG overlays (alignment guides, constraint indicators, sub-element highlights) |
| `BuilderContext.tsx` | Central state provider (~50 properties/methods): canvas ref, selection, history, configs, save, grid, snap, builder mode |
| `BuilderToolbar.tsx` | Element creation (shapes, text, images, SVG, components), object manipulation (layer order, delete, duplicate) |
| `LayersPanel.tsx` | Drag-and-drop layer reorder (@dnd-kit), group expand/collapse, visibility/lock toggles |
| `ComponentsPanel.tsx` | Browse/add brand components from ComponentLibraries collection |
| `PropertiesPanel.tsx` | Design mode: transform, appearance, text properties. Recursive object search for group children. |
| `ElementConfigPanel.tsx` | Configure mode: editable/locked type, permissions, constraints |
| `ExportDialog.tsx` | Multi-format export (PNG, JPEG, SVG, PDF) with DPI presets (72, 300, 600) |
| `StatusBar.tsx` | Zoom slider, grid toggle, snap toggle, constraints toggle (Configure mode only), builder mode selector |
| `TemplateWizard.tsx` | 5-step creation flow: basics → format → brand → review → finalize |
| `TemplateListGrid.tsx` | Template thumbnail gallery with status badges |
| `TemplateBuilderClient.tsx` | Client-side orchestrator: layout, mode-dependent right panel, desktop-only check |
## Builder Modes

- **Design Mode**: Visual editing. Right panel = `PropertiesPanel`. Constraint overlays hidden.
- **Configure Mode**: Permission setup. Right panel = `ElementConfigPanel`. Constraint overlays shown on canvas.

Toggled via `builderMode` state in `BuilderContext`, UI toggle in `StatusBar`.

## Fabric.js 6 Patterns

### Object Type Names

Fabric 6 uses PascalCase: `Rect`, `Circle`, `Line`, `IText`, `Group`, `FabricImage`. Both cases registered in `classRegistry`.

### Group Detection

```typescript
// ✅ Correct — works regardless of type string
if ('_objects' in obj && Array.isArray((obj as any)._objects)) {
  // It's a group with children
}

// ❌ Avoid — type string may vary
if (obj.type === 'Group') { ... }
```

### Group Creation (from ComponentLibraries)

```typescript
// ❌ Bug: Group.fromObject() returns width=0, height=0 in Fabric 6
const group = await Group.fromObject(data)

// ✅ Correct: enlivenObjects + new Group
const children = await util.enlivenObjects(childData) as FabricObject[]
const group = new Group(children, {
  subTargetCheck: true, // Allow clicking children inside the group
})
```

### Sub-element Selection

Groups use `subTargetCheck: true` (NOT `interactive: true` — that causes dragging glitches).

```typescript
// Canvas mouse:down handler detects clicked children
fabricCanvas.on('mouse:down', (e) => {
  if (e.subTargets?.length > 0) {
    const child = e.subTargets[0]
    setSelectedObjectId(child.name)
  }
})
```

### Sub-element Highlight (SVG Overlay)

Selected children inside groups get a blue dashed SVG rectangle overlay computed via `calcTransformMatrix()`:

```typescript
const matrix = child.calcTransformMatrix()
const w = child.width * child.scaleX
const h = child.height * child.scaleY
const cx = matrix[4] // absolute center X
const cy = matrix[5] // absolute center Y
```

### Recursive Object Lookup

PropertiesPanel uses recursive search to find objects inside groups:

```typescript
const findObjectByName = (name: string): FabricObject | undefined => {
  const search = (objects: FabricObject[]): FabricObject | undefined => {
    for (const obj of objects) {
      if (obj.name === name) return obj
      if ('_objects' in obj && Array.isArray(obj._objects)) {
        const found = search(obj._objects)
        if (found) return found
      }
    }
    return undefined
  }
  return search(canvas.getObjects())
}
```

## Canvas Configuration

```typescript
// Template format field structure
format: {
  width: number       // Canvas width in pixels
  height: number      // Canvas height in pixels
  preset: string      // 'instagram-post' | 'facebook-post' | 'a4-portrait' | 'custom' | etc.
  dpi: number         // 72 for web, 300 for print
}
```

## Editable Elements

```typescript
editableElements: [{
  elementId: string,       // Matches Fabric.js object.name
  elementType: 'text' | 'image' | 'shape' | 'group',
  label: string,
  permissions: {
    canEditContent, canMove, canResize, canRotate, canChangeColor, canChangeFont: boolean
  },
  constraints: {
    allowedColors: ColorPalette[],  // Relationship to color-palettes
    allowedFonts: TypographySpec[], // Relationship to typography-specs
    maxCharacters: number,
    minFontSize: number,
    maxFontSize: number,
    aspectRatioLocked: boolean,
  }
}]
```

## Locked Elements

```typescript
lockedElements: [{
  elementId: string,  // Matches Fabric.js object.name
  reason: string,     // Shown to users
}]
```

Locked objects: `selectable: false, evented: false, hasControls: false, hasBorders: false`

## Canvas History

`CanvasHistoryManager` (`src/lib/canvas-history.ts`):
- Full snapshot strategy (captures `canvasData` + `elementConfigs`)
- Max 50 states, FIFO trimming
- Smart batching: `startDrag()`/`endDrag()` for drag operations, immediate capture for discrete actions
- React hook: `useCanvasHistory()` in `src/lib/hooks/useCanvasHistory.ts`

## Snapping System

8 files in `src/lib/canvas/snapping/`:

| File | Purpose |
|------|---------|
| `index.ts` | `SnapManager` — coordinates all sub-systems |
| `types.ts` | `AlignmentGuide`, `SnapResult`, `SnapConfig`, `GuidePriority` |
| `snap-calculator.ts` | Binary snap within MAGNETIC zone (8px @ 100% zoom) |
| `guide-detector.ts` | Canvas + object alignment guide detection |
| `spatial-index.ts` | QuadTree spatial index (`@timohausmann/quadtree-ts`) |
| `animation-manager.ts` | Guides → SVG line data with color coding |
| `constants.ts` | SNAP_ZONES (PREVIEW 16px, MAGNETIC 8px), GUIDE_COLORS |
| `accessibility.ts` | ARIA live region announcements for snaps |

Priority: Canvas center > Sibling center > Canvas edge > Sibling edge > Nearby center > Nearby edge > Distant

## Component Libraries

`ComponentLibraries` collection — reusable brand components added as Groups:

```typescript
{
  name: string,
  brand: Brands,
  category: 'header' | 'footer' | 'card' | 'button' | 'social' | 'custom',
  canvasData: JSON,  // Fabric.js Group serialization
  overridableFields: [{ objectId: string, allowedProperties: string[] }],
}
```

ComponentsPanel fetches via `/api/component-libraries?where[brand][equals]=${brandId}`.

## Export

`ExportDialog` supports:
- **PNG**: DPI presets (72, 300, 600, custom), transparent background
- **JPEG**: DPI presets, quality slider
- **SVG**: Vector export
- **PDF**: Print-ready (300 DPI)

## Data Persistence

- **Auto-save**: localStorage key `template-builder-${templateId}`, 30-sec debounce + blur save
- **API**: PATCH to template with canvasData + elementConfigs + status
- **Preview**: Auto-generated PNG thumbnail in Media collection

## Key Files

- `src/collections/Templates.ts` — Template collection config (status: draft/published/archived)
- `src/collections/ComponentLibraries.ts` — Reusable brand components
- `src/collections/UserCreations.ts` — User-saved modifications
- `src/components/template-builder/` — 12 canvas editor components (BuilderCanvas, BuilderContext, BuilderToolbar, LayersPanel, ComponentsPanel, PropertiesPanel, ElementConfigPanel, ExportDialog, StatusBar, TemplateWizard, TemplateListGrid, TemplateBuilderClient)
- `src/components/admin/TemplateBuilder/` — Admin visual builder tab (custom Payload edit view)
- `src/components/admin/RegeneratePreviewButton.tsx` — Admin preview regeneration button
- `src/lib/canvas-history.ts` — CanvasHistoryManager
- `src/lib/canvas/snapping/` — 8-file snapping system
- `src/lib/hooks/useCanvasHistory.ts` — React hook for undo/redo
- `src/lib/hooks/cleanupThumbnail.ts` — Orphaned thumbnail media cleanup

## Admin Preview Generation

- `autoGeneratePreview` checkbox (default true) — controls automatic preview generation
- `regeneratePreview` UI button (`RegeneratePreviewButton` component) — manual preview trigger
- PNG thumbnail generated in `afterChange` hook, stored in Media collection
- Orphaned thumbnails cleaned up via `cleanupThumbnail.ts` hook

## Admin Visual Builder

Templates have a custom Payload admin view at `/builder` path:

```typescript
// Templates collection admin config
components: {
  views: {
    edit: {
      builder: {
        Component: '/components/admin/TemplateBuilder#TemplateBuilder',
        path: '/builder',
        tab: { href: '/builder', label: 'Visual Builder' },
      },
    },
  },
}
```

This adds a "Visual Builder" tab alongside the default edit view in the Payload admin panel.
