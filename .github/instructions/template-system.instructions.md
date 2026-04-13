# Template System

Related: `collections.instructions.md`, `frontend-patterns.instructions.md`, `AGENTS.md#collections`

## Overview

Templates use **Fabric.js** (v6.9.1) for canvas-based editing. Each template defines:
- Canvas dimensions and format presets
- `canvasData`: Serialized Fabric.js JSON
- `editableElements`: User-modifiable objects with permissions/constraints
- `lockedElements`: Protected brand elements
- `constraints`: Snapping and alignment rules

## Template Builder Components

| Component | Purpose |
|-----------|---------|
| `BuilderCanvas.tsx` | Main Fabric.js canvas, event handlers |
| `BuilderContext.tsx` | Global state (canvas, selection, history) |
| `BuilderToolbar.tsx` | Tools (select, text, shape, image, drawing) |
| `ElementConfigPanel.tsx` | Properties editor (text, fill, stroke, effects) |
| `LayersPanel.tsx` | Object hierarchy with lock/visibility toggles |
| `PropertiesPanel.tsx` | Advanced styling (shadows, gradients, effects) |
| `StatusBar.tsx` | Zoom, position, object counts |
| `TemplateListGrid.tsx` | Template thumbnail gallery |
| `TemplateWizard.tsx` | Template creation flow (category selection, etc.) |
| `TemplateBuilderClient.tsx` | Client-side wrapper |

## Canvas Configuration

```typescript
// Template format field structure
format: {
  width: number       // Canvas width in pixels
  height: number      // Canvas height in pixels
  preset: string      // 'instagram-post' | 'instagram-story' | 'linkedin-post' | 'a4' | etc.
  dpi: number         // 72 for web, 300 for print
}

// Presets available:
// Social: instagram-post (1080x1080), instagram-story (1080x1920), linkedin-post (1200x627)
// Print: a4 (2480x3508), letter (2550x3300), business-card (1050x600)
// Web: web-banner (1920x600), email-header (600x200)
```

## Editable Elements

Define which canvas objects users can modify:

```typescript
editableElements: [
  {
    elementId: string        // Matches Fabric.js object.name
    elementType: 'text' | 'image' | 'shape' | 'group'
    label: string            // User-friendly name in editor UI
    
    permissions: {
      canEditContent: boolean   // Text/image replacement
      canMove: boolean          // Position changes
      canResize: boolean        // Size changes
      canRotate: boolean        // Rotation
      canChangeColor: boolean   // Color picker
      canChangeFont: boolean    // Font selection (text only)
    }
    
    constraints: {
      allowedColors: ColorPalette[]     // Relationship to color-palettes
      allowedFonts: TypographySpec[]    // Relationship to typography-specs
      maxCharacters: number             // Character limit (text only)
      minFontSize: number               // Minimum font size
      maxFontSize: number               // Maximum font size
      aspectRatioLocked: boolean        // Maintain proportions (images)
    }
  }
]
```

## Locked Elements

Protect brand-critical elements from modification:

```typescript
lockedElements: [
  {
    elementId: string    // Matches Fabric.js object.name
    reason: string       // Shown to users: "Logo position is fixed per brand guidelines"
  }
]
```

## Fabric.js Canvas Initialization

```typescript
// src/app/(frontend)/templates/[id]/edit/TemplateEditor.tsx

const canvas = new Canvas(canvasRef.current, {
  width: template.format?.width || 800,
  height: template.format?.height || 600,
  backgroundColor: '#ffffff',
  selection: true,
  preserveObjectStacking: true,
})

// Load template and apply constraints
canvas.loadFromJSON(template.canvasData as object).then(() => {
  canvas.getObjects().forEach((obj) => {
    const objName = obj.name || ''
    
    if (lockedSet.has(objName)) {
      // Fully lock object - not selectable, no events
      obj.set({
        selectable: false,
        evented: false,
        hasControls: false,
        hasBorders: false,
        lockMovementX: true,
        lockMovementY: true,
        lockRotation: true,
        lockScalingX: true,
        lockScalingY: true,
      })
    } else if (editableMap.has(objName)) {
      // Apply permission-based constraints
      applyConstraints(obj, editableMap.get(objName)!)
    } else {
      // Default: lock non-listed elements
      obj.set({ selectable: false, evented: false })
    }
  })
  canvas.renderAll()
})
```

## Applying Constraints

```typescript
const applyConstraints = (obj: FabricObject, config: EditableElement) => {
  const { permissions } = config
  
  obj.set({
    selectable: true,
    evented: true,
    lockMovementX: !permissions.canMove,
    lockMovementY: !permissions.canMove,
    lockRotation: !permissions.canRotate,
    lockScalingX: !permissions.canResize,
    lockScalingY: !permissions.canResize,
    hasControls: permissions.canResize || permissions.canRotate,
  })
}

// Text content validation
const handleTextChange = (value: string) => {
  const config = getEditableConfig(selectedObject)
  
  // Enforce character limit
  if (config?.constraints.maxCharacters && value.length > config.constraints.maxCharacters) {
    return
  }
  
  // Enforce font size bounds
  const fontSize = selectedObject.get('fontSize')
  if (config?.constraints.minFontSize && fontSize < config.constraints.minFontSize) {
    selectedObject.set('fontSize', config.constraints.minFontSize)
  }
  
  selectedObject.set('text', value)
  fabricRef.current?.renderAll()
}
```

## Template → UserCreation Flow

When a user saves their edited template:

```typescript
// Save modified canvas to UserCreations
const handleSave = async () => {
  const canvasData = fabricRef.current.toJSON(['name'])  // Include object names
  
  const response = await fetch('/api/user-creations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: creationName,
      template: template.id,       // Reference to source template
      canvasData,                  // Modified Fabric.js JSON
      status: 'draft',
    }),
  })
}
```

## Canvas JSON Structure

The `canvasData` field stores Fabric.js serialized JSON:

```json
{
  "version": "6.0.0",
  "objects": [
    {
      "type": "Textbox",
      "name": "headline",          // Used for editableElements/lockedElements matching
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

## Key Files

- `src/collections/Templates.ts` - Template collection with editableElements/lockedElements/constraints
- `src/collections/UserCreations.ts` - User-saved template modifications
- `src/components/template-builder/` - All canvas editor components (10 files)
- `src/components/admin/TemplateBuilder/` - Admin template builder with preview generation
- `src/lib/canvas-history.ts` - Undo/redo with smart batching
- `src/lib/canvas/snapping/` - Smart alignment and snapping system
- `src/lib/hooks/useCanvasHistory.ts` - React hook for canvas undo/redo
- `src/app/api/user-creations/route.ts` - Save/load API endpoints

## Canvas History

The `CanvasHistoryManager` provides undo/redo with smart batching:

```typescript
// src/lib/canvas-history.ts
// - Max 50 states stored
// - Debounced updates during drag (500ms window)
// - Immediate capture for discrete actions (add/remove object)
// - Full snapshot strategy optimized for <20KB JSON
```

Hook: `src/lib/hooks/useCanvasHistory.ts`

## Snapping System

Smart alignment guides and pixel-snap grids in `src/lib/canvas/snapping/`:

- Snap to object edges, centers, and canvas bounds
- Visual alignment guide lines
- Constraint-based snapping rules (stored in template `constraints` JSON field)
- Configurable snap threshold

See also: `SNAP_LOCK_IMPLEMENTATION.md`, `SNAPPING_REWRITE.md`, `TESTING_SNAPPING.md`

## Admin Preview Generation

Templates support automatic preview thumbnail generation:

```typescript
// Template collection fields:
{ name: 'autoGeneratePreview', type: 'checkbox', defaultValue: true }
{ name: 'regeneratePreview', type: 'ui' }  // Custom RegeneratePreviewButton component
```

- Preview auto-generated on template creation (in `beforeChange` hook)
- Manual regeneration via `RegeneratePreviewButton` in admin panel
- PNG thumbnail stored in Media collection
- Component: `src/components/admin/TemplateBuilder/`
