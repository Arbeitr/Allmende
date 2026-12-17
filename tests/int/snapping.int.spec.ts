import { describe, it, expect } from 'vitest'
import { SnapCalculator } from '@/lib/canvas/snapping/snap-calculator'
import { GuideDetector } from '@/lib/canvas/snapping/guide-detector'
import { SpatialIndex } from '@/lib/canvas/snapping/spatial-index'
import { SnapManager } from '@/lib/canvas/snapping'
import { SNAP_ZONES, zoomScaled } from '@/lib/canvas/snapping/constants'
import type { AlignmentGuide, SnapConfig } from '@/lib/canvas/snapping/types'
import { GuidePriority } from '@/lib/canvas/snapping/types'

const defaultConfig: SnapConfig = {
  enabled: true,
  previewDistance: SNAP_ZONES.PREVIEW,
  snapToObjects: true,
  snapToCanvas: true,
}

/** Create a minimal mock FabricObject with getBoundingRect and getCoords */
function mockObj(left: number, top: number, width: number, height: number) {
  return {
    left,
    top,
    width,
    height,
    getBoundingRect: () => ({ left, top, width, height }),
    getCoords: () => [
      { x: left, y: top },
      { x: left + width, y: top },
      { x: left + width, y: top + height },
      { x: left, y: top + height },
    ],
    name: `obj-${left}-${top}`,
    selectable: true,
    evented: true,
  } as any
}

function makeGuide(overrides: Partial<AlignmentGuide>): AlignmentGuide {
  return {
    id: 'test-guide',
    type: 'vertical',
    position: 100,
    start: 0,
    end: 600,
    distance: 3,
    distanceFromObject: 50,
    isHardSnap: true,
    priority: GuidePriority.SIBLING_EDGE,
    guideType: 'edge',
    snapEdge: 'centerX',
    ...overrides,
  }
}

// ─── zoomScaled ─────────────────────────────────────────────────────
describe('zoomScaled', () => {
  it('returns unscaled value at zoom = 1', () => {
    expect(zoomScaled(8, 1)).toBe(8)
  })

  it('doubles threshold at zoom = 0.5', () => {
    expect(zoomScaled(8, 0.5)).toBe(16)
  })

  it('halves threshold at zoom = 2', () => {
    expect(zoomScaled(8, 2)).toBe(4)
  })

  it('clamps at minimum zoom 0.1', () => {
    expect(zoomScaled(8, 0)).toBe(80) // 8 / 0.1
  })
})

// ─── SnapCalculator edge-aware math ─────────────────────────────────
describe('SnapCalculator', () => {
  const calc = new SnapCalculator(defaultConfig)

  it('snaps left edge to guide position (snapEdge: left)', () => {
    const obj = mockObj(97, 100, 60, 40) // left=97, near guide at 100
    const guide = makeGuide({
      type: 'vertical',
      position: 100,
      distance: 3,
      snapEdge: 'left',
    })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).not.toBeNull()
    expect(result!.position.left).toBe(100) // left edge at guide
  })

  it('snaps right edge to guide position (snapEdge: right)', () => {
    const obj = mockObj(37, 100, 60, 40) // right=97, near guide at 100
    const guide = makeGuide({
      type: 'vertical',
      position: 100,
      distance: 3,
      snapEdge: 'right',
    })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).not.toBeNull()
    expect(result!.position.left).toBe(40) // right edge at 100 → left = 100 - 60
  })

  it('snaps center to guide position (snapEdge: centerX)', () => {
    const obj = mockObj(67, 100, 60, 40) // center=97, near guide at 100
    const guide = makeGuide({
      type: 'vertical',
      position: 100,
      distance: 3,
      snapEdge: 'centerX',
    })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).not.toBeNull()
    expect(result!.position.left).toBe(70) // center at 100 → left = 100 - 30
  })

  it('snaps top edge to guide (snapEdge: top)', () => {
    const obj = mockObj(50, 97, 60, 40)
    const guide = makeGuide({
      type: 'horizontal',
      position: 100,
      distance: 3,
      snapEdge: 'top',
    })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).not.toBeNull()
    expect(result!.position.top).toBe(100)
  })

  it('snaps bottom edge to guide (snapEdge: bottom)', () => {
    const obj = mockObj(50, 57, 60, 40) // bottom=97
    const guide = makeGuide({
      type: 'horizontal',
      position: 100,
      distance: 3,
      snapEdge: 'bottom',
    })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).not.toBeNull()
    expect(result!.position.top).toBe(60) // bottom at 100 → top = 100 - 40
  })

  it('respects zoom-scaled magnetic zone', () => {
    const obj = mockObj(90, 100, 60, 40)
    // At zoom=2, magnetic zone = 8/2 = 4px. Distance is 6px → outside zone.
    const guide = makeGuide({
      type: 'vertical',
      position: 100,
      distance: 6,
      snapEdge: 'left',
    })

    const result = calc.calculateSnapPosition(obj, [guide], 2)
    expect(result).toBeNull() // Out of zoom-scaled magnetic zone
  })

  it('snaps within zoom-scaled zone at high zoom', () => {
    const obj = mockObj(97, 100, 60, 40)
    const guide = makeGuide({
      type: 'vertical',
      position: 100,
      distance: 3,
      snapEdge: 'left',
    })

    const result = calc.calculateSnapPosition(obj, [guide], 2)
    expect(result).not.toBeNull()
    expect(result!.position.left).toBe(100)
  })

  it('returns null with no guides', () => {
    const obj = mockObj(50, 50, 60, 40)
    const result = calc.calculateSnapPosition(obj, [])
    expect(result).toBeNull()
  })

  it('returns null when all guides are outside magnetic zone', () => {
    const obj = mockObj(50, 50, 60, 40)
    const guide = makeGuide({ distance: 20 }) // Way outside 8px zone
    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result).toBeNull()
  })
})

// ─── GuideDetector ──────────────────────────────────────────────────
describe('GuideDetector', () => {
  const detector = new GuideDetector()

  describe('detectCanvasGuides', () => {
    it('detects canvas center with snapEdge=centerX/centerY', () => {
      // Object centered at (400, 300) in a 800×600 canvas
      const obj = mockObj(370, 280, 60, 40) // center at 400,300
      const guides = detector.detectCanvasGuides(obj, 800, 600, 16, 1)

      const vertCenter = guides.find(
        (g) => g.type === 'vertical' && g.guideType === 'canvas' && g.snapEdge === 'centerX',
      )
      const horizCenter = guides.find(
        (g) => g.type === 'horizontal' && g.guideType === 'canvas' && g.snapEdge === 'centerY',
      )

      expect(vertCenter).toBeDefined()
      expect(horizCenter).toBeDefined()
    })

    it('detects canvas edges with correct snapEdge', () => {
      // Object near left edge
      const obj = mockObj(2, 200, 60, 40) // left=2, near canvas left=0
      const guides = detector.detectCanvasGuides(obj, 800, 600, 16, 1)

      const leftEdge = guides.find((g) => g.type === 'vertical' && g.position === 0)
      expect(leftEdge).toBeDefined()
      expect(leftEdge!.snapEdge).toBe('left')
    })

    it('uses zoom-scaled threshold', () => {
      // Object at left=10, at zoom=2 threshold=16/2=8, so 10 > 8 → no guide
      const obj = mockObj(10, 200, 60, 40)
      const guides = detector.detectCanvasGuides(obj, 800, 600, 16, 2)
      const leftEdge = guides.find((g) => g.type === 'vertical' && g.position === 0)
      expect(leftEdge).toBeUndefined()
    })

    it('detects guide within zoom-scaled threshold', () => {
      // At zoom=2, threshold=16/2=8. Object left=6 → distance 6 < 8 → detected
      const obj = mockObj(6, 200, 60, 40)
      const guides = detector.detectCanvasGuides(obj, 800, 600, 16, 2)
      const leftEdge = guides.find((g) => g.type === 'vertical' && g.position === 0)
      expect(leftEdge).toBeDefined()
    })
  })

  describe('detectEdgeAlignment', () => {
    it('stores snapEdge from the moving object edge', () => {
      const moving = mockObj(98, 100, 60, 40) // left=98
      const target = mockObj(100, 200, 80, 50) // left=100
      // moving.left(98) vs target.left(100) → distance=2, objKey='left'

      const guides = detector.detectEdgeAlignment(moving, [target], 16, 1)
      const leftGuide = guides.find((g) => g.snapEdge === 'left' && g.position === 100)
      expect(leftGuide).toBeDefined()
    })

    it('detects right-to-right alignment with snapEdge=right', () => {
      const moving = mockObj(20, 100, 60, 40) // right=80
      const target = mockObj(0, 200, 78, 50) // right=78
      // moving.right(80) vs target.right(78) → distance=2

      const guides = detector.detectEdgeAlignment(moving, [target], 16, 1)
      const rightGuide = guides.find((g) => g.snapEdge === 'right')
      expect(rightGuide).toBeDefined()
      expect(rightGuide!.position).toBe(78)
    })

    it('detects center-to-center alignment with snapEdge=centerX', () => {
      const moving = mockObj(68, 100, 60, 40) // centerX=98
      const target = mockObj(60, 200, 80, 50) // centerX=100

      const guides = detector.detectEdgeAlignment(moving, [target], 16, 1)
      const centerGuide = guides.find((g) => g.snapEdge === 'centerX')
      expect(centerGuide).toBeDefined()
      expect(centerGuide!.position).toBe(100)
    })
  })

  describe('filterAndPrioritize', () => {
    it('merges nearby guides keeping higher priority', () => {
      const g1 = makeGuide({ position: 100, priority: GuidePriority.SIBLING_EDGE, distance: 2 })
      const g2 = makeGuide({
        id: 'g2',
        position: 101,
        priority: GuidePriority.SIBLING_CENTER,
        distance: 1,
      })

      const result = detector.filterAndPrioritize([g1, g2])
      // Guides within GUIDE_MERGE_THRESHOLD (3px) merged, higher priority kept
      expect(result.length).toBe(1)
    })

    it('filters out guides with NaN position', () => {
      const valid = makeGuide({ position: 100, distance: 2 })
      const invalid = makeGuide({ id: 'nan-guide', position: NaN, distance: 3 })

      const result = detector.filterAndPrioritize([valid, invalid])
      expect(result.length).toBe(1)
      expect(result[0].position).toBe(100)
    })

    it('filters out guides with NaN distance', () => {
      const valid = makeGuide({ position: 100, distance: 2 })
      const invalid = makeGuide({ id: 'nan-dist', position: 50, distance: NaN })

      const result = detector.filterAndPrioritize([valid, invalid])
      expect(result.length).toBe(1)
    })

    it('returns empty array for all-invalid guides', () => {
      const result = detector.filterAndPrioritize([
        makeGuide({ position: NaN, distance: 2 }),
        makeGuide({ id: 'g2', position: 100, distance: NaN }),
      ])
      expect(result).toEqual([])
    })
  })
})

// ─── SnapCalculator defensive checks ────────────────────────────────
describe('SnapCalculator (defensive)', () => {
  const calc = new SnapCalculator(defaultConfig)

  it('returns null for object with NaN bounds', () => {
    const nanObj = {
      left: NaN,
      top: 0,
      width: 60,
      height: 40,
      getBoundingRect: () => ({ left: NaN, top: 0, width: 60, height: 40 }),
    } as any

    const guide = makeGuide({ distance: 3, snapEdge: 'left' })
    const result = calc.calculateSnapPosition(nanObj, [guide])
    expect(result).toBeNull()
  })

  it('returns null for object with Infinity bounds', () => {
    const infObj = {
      left: 0,
      top: 0,
      width: Infinity,
      height: 40,
      getBoundingRect: () => ({ left: 0, top: 0, width: Infinity, height: 40 }),
    } as any

    const guide = makeGuide({ distance: 3, snapEdge: 'left' })
    const result = calc.calculateSnapPosition(infObj, [guide])
    expect(result).toBeNull()
  })
})

// ─── SpatialIndex defensive checks ──────────────────────────────────
describe('SpatialIndex (defensive)', () => {
  it('handles zero-dimension canvas without throwing', () => {
    expect(() => new SpatialIndex(0, 0)).not.toThrow()
  })

  it('handles negative-dimension canvas without throwing', () => {
    expect(() => new SpatialIndex(-100, -200)).not.toThrow()
  })

  it('returns empty array when querying empty index', () => {
    const index = new SpatialIndex(800, 600)
    const obj = mockObj(100, 100, 50, 50)
    const result = index.queryNearby(obj, 200)
    expect(result).toEqual([])
  })

  it('invalidates cache on rebuild', () => {
    const index = new SpatialIndex(800, 600)
    const obj1 = mockObj(100, 100, 50, 50)
    const obj2 = mockObj(200, 200, 50, 50)

    index.rebuild([obj1, obj2])

    // Query to populate cache
    const query = mockObj(110, 110, 30, 30)
    const result1 = index.queryNearby(query, 200)
    expect(result1.length).toBeGreaterThan(0)

    // Rebuild with empty list — cache should be cleared
    index.rebuild([])
    const result2 = index.queryNearby(query, 200)
    expect(result2).toEqual([])
  })
})

// ─── Guide ID stability ─────────────────────────────────────────────
describe('Guide ID stability', () => {
  const detector = new GuideDetector()

  it('produces same guide ID for same object at different positions during drag', () => {
    // Simulate dragging: same named object at two different positions
    // Both positions keep left edge within threshold of the moving object
    const target1 = { ...mockObj(100, 200, 80, 50), name: 'box-1' }
    const target2 = { ...mockObj(103, 220, 80, 50), name: 'box-1' } // moved slightly

    const moving = mockObj(98, 100, 60, 40)

    const guides1 = detector.detectEdgeAlignment(moving, [target1], 16, 1)
    const guides2 = detector.detectEdgeAlignment(moving, [target2], 16, 1)

    // Both should use obj.name 'box-1' in the ID, not bounds
    const idsWithBox1_v1 = guides1.filter((g) => g.id.includes('box-1'))
    const idsWithBox1_v2 = guides2.filter((g) => g.id.includes('box-1'))

    expect(idsWithBox1_v1.length).toBeGreaterThan(0)
    expect(idsWithBox1_v2.length).toBeGreaterThan(0)
  })

  it('does not include bounds coordinates in guide IDs', () => {
    const target = { ...mockObj(100, 200, 80, 50), name: 'stable-obj' }
    const moving = mockObj(98, 100, 60, 40)

    const guides = detector.detectEdgeAlignment(moving, [target], 16, 1)

    // No guide ID should contain the old bounds-based pattern
    guides.forEach((g) => {
      expect(g.id).not.toMatch(/obj-\d+-\d+-\d+-\d+/)
    })
  })
})

// ─── Regressions: zoomed canvas + non-left/top origins ──────────────
describe('SnapManager (zoomed canvas)', () => {
  // The builder sizes the canvas element to template * zoom
  function mockCanvas(templateW: number, templateH: number, zoom: number, objects: any[] = []) {
    return {
      getWidth: () => templateW * zoom,
      getHeight: () => templateH * zoom,
      getZoom: () => zoom,
      getObjects: () => objects,
    } as any
  }

  it('places canvas guides in template coordinates, not screen pixels', () => {
    const manager = new SnapManager(mockCanvas(1080, 1920, 0.32), defaultConfig)
    const obj = mockObj(540 - 100 + 3, 960 - 50 + 3, 200, 100) // 3px off true center

    const guides = manager.detectGuides(obj, 0.32)
    const vertical = guides.find((g) => g.type === 'vertical' && g.snapEdge === 'centerX')
    const horizontal = guides.find((g) => g.type === 'horizontal' && g.snapEdge === 'centerY')

    expect(vertical?.position).toBe(540)
    expect(vertical?.end).toBe(1920)
    expect(horizontal?.position).toBe(960)
  })

  it('does not report a false center at the scaled canvas size', () => {
    const manager = new SnapManager(mockCanvas(1080, 1080, 0.57), defaultConfig)
    const scaledCenter = (1080 * 0.57) / 2 // ≈ 308, where the old bug put the center
    const obj = mockObj(scaledCenter - 50, scaledCenter - 50, 100, 100)

    const guides = manager.detectGuides(obj, 0.57)
    expect(guides.filter((g) => g.guideType === 'canvas')).toHaveLength(0)
  })

  it('ignores members of a moving multi-selection as snap targets', () => {
    const a = mockObj(100, 100, 50, 50)
    const b = mockObj(300, 100, 50, 50)
    const manager = new SnapManager(mockCanvas(1080, 1080, 1, [a, b]), {
      ...defaultConfig,
      snapToCanvas: false,
    })
    manager.rebuildIndex()

    const selection = { ...mockObj(100, 100, 250, 50), getObjects: () => [a, b] }
    expect(manager.detectGuides(selection, 1)).toHaveLength(0)
  })
})

describe('SnapCalculator (bbox delta)', () => {
  it('moves by the bbox delta when left/top differ from the bbox (rotation, center origin)', () => {
    const calc = new SnapCalculator(defaultConfig)
    // Center-origin object: left/top is its center, bbox starts 50px earlier
    const obj = { ...mockObj(47, 100, 100, 40), left: 97, top: 120 }
    const guide = makeGuide({ type: 'vertical', position: 50, distance: 3, snapEdge: 'left' })

    const result = calc.calculateSnapPosition(obj, [guide])
    expect(result!.position.left).toBe(100) // shifted by +3 like the bbox
    expect(result!.position.top).toBe(120) // untouched axis
  })
})
