# Template System

The Brand Platform template system uses **Fabric.js** for interactive canvas-based editing with brand enforcement through constraints and permissions.

## Overview

Templates are reusable marketing material designs that enforce brand guidelines while allowing controlled customization. Each template defines:

- **Canvas Configuration**: Dimensions, format presets, DPI settings
- **Canvas Data**: Serialized Fabric.js scene with all visual elements
- **Editable Elements**: User-modifiable objects with granular permissions
- **Locked Elements**: Protected brand elements (logos, layouts)
- **Brand Constraints**: Enforced colors, fonts, and sizing rules

## Canvas Formats

### Preset Formats

```typescript
// Available presets with dimensions
const formats = {
  // Social Media
  'instagram-post': { width: 1080, height: 1080, dpi: 72 },
  'instagram-story': { width: 1080, height: 1920, dpi: 72 },
  'facebook-post': { width: 1200, height: 630, dpi: 72 },
  'linkedin-post': { width: 1200, height: 627, dpi: 72 },
  'twitter-header': { width: 1500, height: 500, dpi: 72 },
  
  // Print
  'a4': { width: 2480, height: 3508, dpi: 300 },          // 210 x 297 mm
  'letter': { width: 2550, height: 3300, dpi: 300 },      // 8.5 x 11 in
  'business-card': { width: 1050, height: 600, dpi: 300 }, // 3.5 x 2 in
  'flyer-a5': { width: 1748, height: 2480, dpi: 300 },    // 148 x 210 mm
  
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

## Editable Elements

Editable elements define what users can modify and how:

```typescript
{
  editableElements: [
    {
      elementId: 'headline',           // Must match fabric object.name
      elementType: 'text',              // text | image | shape | group
      label: 'Main Headline',           // UI display name
      
      permissions: {
        canEditContent: true,           // Change text/replace image
        canMove: true,                  // Reposition on canvas
        canResize: true,                // Change dimensions
        canRotate: true,                // Rotate object
        canChangeColor: true,           // Access color picker
        canChangeFont: true,            // Select different font
      },
      
      constraints: {
        allowedColors: ['<color-palette-id>'],      // Limit to specific palettes
        allowedFonts: ['<typography-spec-id>'],     // Limit to brand fonts
        maxCharacters: 50,                          // Character limit (text)
        minFontSize: 24,                            // Minimum pt size
        maxFontSize: 72,                            // Maximum pt size
        aspectRatioLocked: false,                   // Maintain proportions
      }
    }
  ]
}
```

### Element Types

| Type | Purpose | Special Constraints |
|------|---------|---------------------|
| `text` | Headings, body copy, labels | Font, size, character limits |
| `image` | Photos, illustrations | Aspect ratio, replacement allowed |
| `shape` | Rectangles, circles, paths | Fill/stroke colors only |
| `group` | Combined elements | All permissions apply to children |

### Permission Scenarios

```typescript
// Scenario 1: Fixed headline with color change only
{
  elementId: 'brand-tagline',
  permissions: {
    canEditContent: false,
    canMove: false,
    canResize: false,
    canRotate: false,
    canChangeColor: true,    // Only this is allowed
    canChangeFont: false,
  }
}

// Scenario 2: Flexible text area
{
  elementId: 'body-text',
  permissions: {
    canEditContent: true,
    canMove: true,
    canResize: true,
    canRotate: false,
    canChangeColor: true,
    canChangeFont: true,
  },
  constraints: {
    maxCharacters: 200,
    minFontSize: 12,
    maxFontSize: 18,
  }
}

// Scenario 3: Replaceable image with fixed position
{
  elementId: 'product-image',
  elementType: 'image',
  permissions: {
    canEditContent: true,    // Replace image
    canMove: false,          // Position locked
    canResize: false,        // Size locked
    canRotate: false,
  },
  constraints: {
    aspectRatioLocked: true, // Maintain original proportions
  }
}
```

## Locked Elements

Protect critical brand elements from any modification:

```typescript
{
  lockedElements: [
    {
      elementId: 'company-logo',
      reason: 'Logo positioning is fixed per brand guidelines'
    },
    {
      elementId: 'legal-disclaimer',
      reason: 'Legal text cannot be modified'
    }
  ]
}
```

**Behavior:**
- Not selectable on canvas
- No visual controls (resize handles, rotation)
- No event handlers (click, drag)
- Displayed with lock icon in layers panel

## Template Builder

The admin template builder (`/template-builder`) provides a visual interface for creating templates.

### Features

1. **Visual Canvas Editor**
   - Add text, images, shapes, and groups
   - Drag-and-drop positioning
   - Resize, rotate, and style elements
   - Layer management with reordering

2. **Element Configuration Panel**
   - Set element ID and label
   - Configure permissions checkboxes
   - Define constraints (colors, fonts, sizes)
   - Mark elements as locked

3. **Brand Enforcement**
   - Color picker shows only brand colors
   - Font selector shows only brand typography
   - Real-time constraint validation

4. **Preview & Testing**
   - Switch between edit mode and user view
   - Test constraints and permissions
   - Export canvas data

### Template Builder Workflow

```
1. Select Format
   ↓
2. Add Elements (text, images, shapes)
   ↓
3. Design Layout
   ↓
4. Configure Element Permissions
   ↓
5. Set Constraints (colors, fonts)
   ↓
6. Lock Brand Elements
   ↓
7. Preview & Test
   ↓
8. Publish Template
```

## Canvas Data Structure

Templates store Fabric.js canvas state as JSON:

```json
{
  "version": "5.3.0",
  "objects": [
    {
      "type": "text",
      "name": "headline",
      "text": "Welcome to Our Brand",
      "left": 100,
      "top": 50,
      "fill": "#1a1a1a",
      "fontFamily": "Inter",
      "fontSize": 48,
      "fontWeight": "bold"
    },
    {
      "type": "image",
      "name": "hero-image",
      "left": 100,
      "top": 150,
      "width": 800,
      "height": 600,
      "src": "data:image/png;base64,..."
    }
  ],
  "background": "#ffffff"
}
```

## Smart Alignment & Guides

Templates support Figma-style alignment guides for precise positioning:

### Features

- **Grid System**: Configurable grid with snap-to-grid
- **Alignment Guides**: Visual feedback for edge/center alignment
- **Smart Snapping**: Auto-snap to nearby elements
- **Measurement Labels**: Display distances between elements
- **Keyboard Shortcuts**: Arrow keys for fine-tuning

### Usage

```typescript
import { 
  findAlignmentGuides, 
  snapToGrid, 
  drawAlignmentGuides,
  GUIDE_COLORS 
} from '@/lib/canvas-guides'

// Enable guides during object movement
canvas.on('object:moving', (e) => {
  const obj = e.target
  const guides = findAlignmentGuides(canvas, obj, {
    snapThreshold: 5,
    alignToCanvas: true,
    alignToObjects: true
  })
  
  if (guides.length > 0) {
    // Snap to guide
    const snapped = snapToGuide(obj, guides[0])
    obj.set(snapped)
    
    // Draw visual feedback
    drawAlignmentGuides(canvas, guides)
  }
})
```

## History & Undo/Redo

Templates support full undo/redo via `CanvasHistoryManager`:

```typescript
// src/lib/canvas-history.ts
const historyManager = new CanvasHistoryManager(canvas, {
  maxStates: 50,        // Maximum undo states
  debounceMs: 300,      // Debounce rapid changes
})

// Undo/Redo
historyManager.undo()
historyManager.redo()
historyManager.canUndo()
historyManager.canRedo()
historyManager.clear()
```

**Tracked Actions:**
- Add/remove objects
- Modify properties (position, size, color, text)
- Reorder layers
- Group/ungroup objects

## User Creation Flow

When users create content from templates:

1. **Load Template**: Fetch template with canvas data
2. **Initialize Canvas**: Load Fabric.js with template JSON
3. **Apply Constraints**: Lock elements, limit permissions
4. **User Edits**: Allow modifications within constraints
5. **Export**: Generate high-res image + save to UserCreations
6. **Download**: PNG, JPG, PDF formats

```typescript
// Example: User editing flow
const userCanvas = new Canvas(canvasRef.current, {
  width: template.format.width,
  height: template.format.height,
})

// Load template
await userCanvas.loadFromJSON(template.canvasData)

// Apply constraints
template.editableElements.forEach(({ elementId, permissions, constraints }) => {
  const obj = userCanvas.getObjects().find(o => o.name === elementId)
  
  if (!permissions.canMove) {
    obj.set({ lockMovementX: true, lockMovementY: true })
  }
  
  if (!permissions.canResize) {
    obj.set({ lockScalingX: true, lockScalingY: true })
  }
  
  if (constraints.allowedColors) {
    // Limit color picker to brand colors
    showColorPicker(constraints.allowedColors)
  }
})
```

## Template Publishing

Templates have two states:

- **Draft**: Only visible to creator, allows testing
- **Published**: Visible to all users, enforces versioning

```typescript
// Publish template
await payload.update({
  collection: 'templates',
  id: templateId,
  data: {
    _status: 'published',
    publishedAt: new Date(),
  }
})
```

## Performance Optimization

### Canvas Rendering

```typescript
// Use requestAnimationFrame for smooth updates
const updateCanvas = throttle(() => {
  canvas.requestRenderAll()
}, 16) // ~60fps

// Disable canvas during drag for better performance
canvas.on('object:moving', () => {
  canvas.renderOnAddRemove = false
})

canvas.on('object:modified', () => {
  canvas.renderOnAddRemove = true
  canvas.requestRenderAll()
})
```

### Image Optimization

```typescript
// Load images at appropriate resolution
const optimizeImage = (src: string, maxWidth: number) => {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, maxWidth / img.width)
      canvas.width = img.width * scale
      canvas.height = img.height * scale
      
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height)
      
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.src = src
  })
}
```

## Export Formats

Templates support multiple export formats:

| Format | DPI | Use Case |
|--------|-----|----------|
| PNG | 72-300 | Web, presentations |
| JPG | 72-300 | Photos, email |
| PDF | 300 | Print-ready documents |
| SVG | Vector | Scalable graphics |

```typescript
// Export canvas
const exportTemplate = async (format: 'png' | 'jpg' | 'pdf') => {
  const multiplier = format === 'pdf' ? 300/72 : 1
  
  const dataURL = canvas.toDataURL({
    format: format === 'jpg' ? 'jpeg' : 'png',
    quality: 0.9,
    multiplier,
  })
  
  return dataURL
}
```

## Snapping System

The canvas supports smart object snapping via `CanvasSnappingManager`:

- **Guide detection**: Edge, center, and spacing alignment
- **QuadTree optimization**: Efficient spatial queries for nearby objects
- **Visual feedback**: Alignment guide lines drawn during drag
- **Configurable**: Snap threshold, guide colors, enabled/disabled

Key files: `src/lib/canvas/snap-manager.ts`, `src/lib/canvas/snap-types.ts`

## Preview Generation

Templates support automatic preview thumbnail generation:

- **`autoGeneratePreview`**: Boolean field on Templates collection — when enabled, a `beforeChange` hook generates a thumbnail on save
- **`RegeneratePreviewButton`**: Admin UI component (`src/components/admin/RegeneratePreviewButton.tsx`) for manually triggering preview regeneration

> **Note:** Server-side preview generation via `/api/v1/templates/:id/generate-preview` returns 501 due to native module dependencies. Previews must be generated client-side in the template builder.

## Related Documentation

- [Collections](./collections.md) - Template data structure
- [API Reference](./api-reference.md) - Template endpoints
- [UI Components](./ui-components.md) - Builder components
