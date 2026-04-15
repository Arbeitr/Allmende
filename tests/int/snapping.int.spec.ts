import { describe, it, expect } from 'vitest'
import { SnapCalculator } from '@/lib/canvas/snapping/snap-calculator'
import { GuideDetector } from '@/lib/canvas/snapping/guide-detector'
import { SNAP_ZONES, zoomScaled } from '@/lib/canvas/snapping/constants'
import type { AlignmentGuide, SnapConfig } from '@/lib/canvas/snapping/types'
import { GuidePriority } from '@/lib/canvas/snapping/types'

const defaultConfig: SnapConfig = {
  enabled: true,
  previewDistance: SNAP_ZONES.PREVIEW,
  snapToObjects: true,
  snapToCanvas: true,
  snapToGrid: false,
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

      const vertCenter = guides.find((g) => g.type === 'vertical' && g.guideType === 'canvas' && g.snapEdge === 'centerX')
      const horizCenter = guides.find((g) => g.type === 'horizontal' && g.guideType === 'canvas' && g.snapEdge === 'centerY')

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
      const g2 = makeGuide({ id: 'g2', position: 101, priority: GuidePriority.SIBLING_CENTER, distance: 1 })

      const result = detector.filterAndPrioritize([g1, g2])
      // Guides within GUIDE_MERGE_THRESHOLD (3px) merged, higher priority kept
      expect(result.length).toBe(1)
    })
  })
})
