/**
 * Canvas Skeleton Utility
 *
 * Transforms Fabric.js canvas JSON into a lightweight "skeleton" preview
 * by replacing text and images with colored placeholder rectangles.
 *
 * Benefits:
 * - No font loading required (text → rectangles)
 * - No image fetching (images → placeholder rects)
 * - Fast rendering with only primitives
 * - Preserves layout and element colors
 */

// Fabric.js object types
interface FabricObjectJSON {
  type: string
  name?: string
  left?: number
  top?: number
  width?: number
  height?: number
  scaleX?: number
  scaleY?: number
  angle?: number
  fill?: string | object | null
  stroke?: string | null
  strokeWidth?: number
  text?: string
  fontSize?: number
  lineHeight?: number
  opacity?: number
  visible?: boolean
  rx?: number
  ry?: number
  radius?: number
  // For groups
  objects?: FabricObjectJSON[]
  // Catch-all for other properties
  [key: string]: unknown
}

export interface CanvasJSON {
  version: string
  objects: FabricObjectJSON[]
  background?: string | object
}

// Text object types that need skeleton conversion
const TEXT_TYPES = ['textbox', 'i-text', 'text']
const IMAGE_TYPES = ['image']
const GROUP_TYPES = ['group']
const PATH_TYPES = ['path', 'polygon', 'polyline']

// Fallback colors (Zinc palette)
const SKELETON_FALLBACK = {
  text: '#d4d4d8', // Zinc-300 - for text without fill
  image: '#a1a1aa', // Zinc-400 - for all image placeholders
  path: '#e4e4e7', // Zinc-200 - for complex shapes without fill
}

/**
 * Check if a fill value is valid (not null, undefined, or transparent)
 */
function isValidFill(fill: string | object | null | undefined): fill is string | object {
  if (!fill) return false
  if (typeof fill === 'string') {
    const lower = fill.toLowerCase()
    return lower !== 'transparent' && lower !== 'none' && lower !== ''
  }
  // Gradient or pattern objects are valid
  return typeof fill === 'object'
}

/**
 * Get fill color string, with fallback
 */
function getFillColor(fill: string | object | null | undefined, fallback: string): string {
  if (!isValidFill(fill)) return fallback
  if (typeof fill === 'string') return fill
  // For gradients/patterns, return fallback (we can't easily render those)
  return fallback
}

/**
 * Estimate text block height based on font size, line height, and content
 */
function estimateTextHeight(obj: FabricObjectJSON): number {
  const fontSize = obj.fontSize || 24
  const lineHeight = obj.lineHeight || 1.2
  const text = obj.text || ''

  // Count lines (including text wrapping approximation)
  const explicitLines = (text.match(/\n/g) || []).length + 1

  // If we have a width, estimate wrapped lines
  if (obj.width && fontSize > 0) {
    // Rough approximation: ~0.6 characters per fontSize unit of width
    const charsPerLine = Math.floor((obj.width * 0.6) / (fontSize * 0.5)) || 1
    const totalChars = text.length
    const wrappedLines = Math.ceil(totalChars / charsPerLine)
    const estimatedLines = Math.max(explicitLines, wrappedLines)
    return fontSize * lineHeight * estimatedLines
  }

  return fontSize * lineHeight * explicitLines
}

/**
 * Transform a text object into a skeleton rectangle
 */
function textToSkeleton(obj: FabricObjectJSON): FabricObjectJSON {
  const estimatedHeight = estimateTextHeight(obj)
  const fillColor = getFillColor(obj.fill, SKELETON_FALLBACK.text)

  return {
    type: 'rect',
    name: obj.name ? `${obj.name}-skeleton` : undefined,
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    width: obj.width || 200,
    height: estimatedHeight,
    scaleX: obj.scaleX ?? 1,
    scaleY: obj.scaleY ?? 1,
    angle: obj.angle ?? 0,
    fill: fillColor,
    opacity: obj.opacity ?? 1,
    visible: obj.visible ?? true,
    rx: 4,
    ry: 4,
    selectable: false,
    evented: false,
  }
}

/**
 * Transform an image object into a skeleton rectangle
 */
function imageToSkeleton(obj: FabricObjectJSON): FabricObjectJSON {
  return {
    type: 'rect',
    name: obj.name ? `${obj.name}-skeleton` : undefined,
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    width: (obj.width || 200) * (obj.scaleX ?? 1),
    height: (obj.height || 200) * (obj.scaleY ?? 1),
    scaleX: 1, // Already applied to width/height
    scaleY: 1,
    angle: obj.angle ?? 0,
    fill: SKELETON_FALLBACK.image,
    opacity: obj.opacity ?? 1,
    visible: obj.visible ?? true,
    rx: 4,
    ry: 4,
    selectable: false,
    evented: false,
  }
}

/**
 * Transform a path/polygon object into a skeleton rectangle
 */
function pathToSkeleton(obj: FabricObjectJSON): FabricObjectJSON {
  const fillColor = getFillColor(obj.fill, SKELETON_FALLBACK.path)
  const strokeColor = obj.stroke || undefined

  return {
    type: 'rect',
    name: obj.name ? `${obj.name}-skeleton` : undefined,
    left: obj.left ?? 0,
    top: obj.top ?? 0,
    width: (obj.width || 100) * (obj.scaleX ?? 1),
    height: (obj.height || 100) * (obj.scaleY ?? 1),
    scaleX: 1,
    scaleY: 1,
    angle: obj.angle ?? 0,
    fill: fillColor,
    stroke: strokeColor,
    strokeWidth: obj.strokeWidth ?? 1,
    opacity: obj.opacity ?? 1,
    visible: obj.visible ?? true,
    rx: 4,
    ry: 4,
    selectable: false,
    evented: false,
  }
}

/**
 * Transform a group recursively
 */
function groupToSkeleton(obj: FabricObjectJSON): FabricObjectJSON {
  if (!obj.objects || obj.objects.length === 0) {
    // Empty group - convert to simple rect
    return pathToSkeleton(obj)
  }

  return {
    ...obj,
    objects: obj.objects.map(transformToSkeleton),
  }
}

/**
 * Transform a single object to its skeleton representation
 */
function transformToSkeleton(obj: FabricObjectJSON): FabricObjectJSON {
  const type = obj.type?.toLowerCase() || ''

  // Text → Rectangle with text color
  if (TEXT_TYPES.includes(type)) {
    return textToSkeleton(obj)
  }

  // Image → Zinc placeholder rectangle
  if (IMAGE_TYPES.includes(type)) {
    return imageToSkeleton(obj)
  }

  // Group → Recursively transform children
  if (GROUP_TYPES.includes(type)) {
    return groupToSkeleton(obj)
  }

  // Path/Polygon → Simplified rectangle
  if (PATH_TYPES.includes(type)) {
    return pathToSkeleton(obj)
  }

  // Keep shapes as-is (Rect, Circle, Line, Ellipse, Triangle)
  // These are simple primitives that render fast without issues
  return {
    ...obj,
    selectable: false,
    evented: false,
  }
}

/**
 * Transform full canvas JSON to skeleton preview format
 *
 * @param canvasData - The original Fabric.js canvas JSON
 * @returns Transformed canvas JSON with skeleton placeholders
 */
export function createSkeletonCanvas(canvasData: CanvasJSON): CanvasJSON {
  return {
    ...canvasData,
    objects: canvasData.objects.map(transformToSkeleton),
  }
}

/**
 * Type guard to check if an object is valid CanvasJSON
 */
export function isCanvasJSON(data: unknown): data is CanvasJSON {
  if (!data || typeof data !== 'object') return false
  const obj = data as Record<string, unknown>
  return Array.isArray(obj.objects)
}
