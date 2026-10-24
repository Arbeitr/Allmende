import { describe, it, expect } from 'vitest'
import {
  applyViewportWidth,
  computeGridGeometry,
  parseColumnRatio,
  resolveBreakpoint,
} from '@/lib/layout/grid-geometry'
import { normalizeLegacyLayoutSystem, parseLegacyLength } from '@/lib/brand-import'

describe('parseColumnRatio', () => {
  it('accepts space, colon and comma separators', () => {
    expect(parseColumnRatio('2 1 1', 3)).toEqual([2, 1, 1])
    expect(parseColumnRatio('2:1:1', 3)).toEqual([2, 1, 1])
    expect(parseColumnRatio('1, 1.5', 2)).toEqual([1, 1.5])
  })

  it('rejects wrong counts, non-numbers and non-positive weights', () => {
    expect(parseColumnRatio('2 1', 3)).toBeNull()
    expect(parseColumnRatio('a b', 2)).toBeNull()
    expect(parseColumnRatio('1 0', 2)).toBeNull()
    expect(parseColumnRatio('', 2)).toBeNull()
  })
})

describe('computeGridGeometry', () => {
  it('returns null without a page size', () => {
    expect(computeGridGeometry({ width: 100 })).toBeNull()
  })

  it('lays out equal columns with gutters inside the margins', () => {
    const g = computeGridGeometry({
      width: 100,
      height: 50,
      margins: { left: 10, right: 10 },
      columns: { count: 4, gutter: 2 },
    })!
    expect(g.columns).toHaveLength(4)
    expect(g.columns[0].x).toBe(10)
    expect(g.columns[0].width).toBeCloseTo(18.5)
    const last = g.columns[3]
    expect(last.x + last.width).toBeCloseTo(90)
  })

  it('weights columns by ratio', () => {
    const g = computeGridGeometry({
      width: 100,
      height: 50,
      columns: { count: 3, gutter: 0, ratio: '2 1 1' },
    })!
    expect(g.columns.map((c) => c.width)).toEqual([50, 25, 25])
  })

  it('falls back to equal columns for an invalid ratio', () => {
    const g = computeGridGeometry({
      width: 90,
      height: 50,
      columns: { count: 3, gutter: 0, ratio: '2 1' },
    })!
    expect(g.columns.map((c) => c.width)).toEqual([30, 30, 30])
  })

  it('extends the bleed rectangle beyond the trim size per side', () => {
    const g = computeGridGeometry({
      width: 210,
      height: 297,
      unit: 'mm',
      bleed: { top: 3, right: 3, bottom: 3, left: 3 },
    })!
    expect(g.bleedRect).toEqual({ x: -3, y: -3, width: 216, height: 303 })
    expect(g.trim).toEqual({ x: 0, y: 0, width: 210, height: 297 })
  })

  it('handles asymmetric margins and safe zones', () => {
    const g = computeGridGeometry({
      width: 100,
      height: 100,
      margins: { top: 5, right: 10, bottom: 20, left: 15 },
      safeZone: { top: 8, bottom: 8 },
    })!
    expect(g.content).toEqual({ x: 15, y: 5, width: 75, height: 75 })
    expect(g.safeRect).toEqual({ x: 0, y: 8, width: 100, height: 84 })
  })

  it('has no safe rect without a safe zone', () => {
    expect(computeGridGeometry({ width: 10, height: 10 })!.safeRect).toBeNull()
  })

  it('centres content when a max content width applies', () => {
    const g = computeGridGeometry({
      width: 1000,
      height: 500,
      margins: { left: 20, right: 20 },
      maxContentWidth: 600,
    })!
    expect(g.content.x).toBe(200)
    expect(g.content.width).toBe(600)
  })

  it('creates rows and baseline lines inside the content area', () => {
    const g = computeGridGeometry({
      width: 100,
      height: 100,
      margins: { top: 10, bottom: 10 },
      rows: { count: 2, gutter: 0 },
      baseline: { increment: 20, offset: 0 },
    })!
    expect(g.rows.map((r) => [r.y, r.height])).toEqual([
      [10, 40],
      [50, 40],
    ])
    expect(g.baselines).toEqual([10, 30, 50, 70, 90])
  })

  it('positions zones by column and row span and clamps overflow', () => {
    const g = computeGridGeometry({
      width: 100,
      height: 100,
      columns: { count: 4, gutter: 0 },
      rows: { count: 2, gutter: 0 },
      zones: [
        { name: 'Logo', colStart: 1, colSpan: 2, rowStart: 1, rowSpan: 1 },
        { name: 'Overflow', colStart: 4, colSpan: 5 },
      ],
    })!
    expect(g.zones[0].rect).toEqual({ x: 0, y: 0, width: 50, height: 50 })
    // Full height without a row start, span cut at the last column
    expect(g.zones[1].rect).toEqual({ x: 75, y: 0, width: 25, height: 100 })
  })
})

describe('breakpoints', () => {
  const breakpoints = [
    { name: 'Mobile', minWidth: 0, maxWidth: 639, columns: 4, gutter: 16, margin: 16 },
    { name: 'Tablet', minWidth: 640, maxWidth: 1023, columns: 8 },
    { name: 'Desktop', minWidth: 1024, columns: 12 },
  ]

  it('resolves the breakpoint for a viewport width', () => {
    expect(resolveBreakpoint(breakpoints, 375)?.name).toBe('Mobile')
    expect(resolveBreakpoint(breakpoints, 640)?.name).toBe('Tablet')
    expect(resolveBreakpoint(breakpoints, 1920)?.name).toBe('Desktop')
    expect(resolveBreakpoint([], 500)).toBeNull()
  })

  it('applies breakpoint columns, gutter and margin and drops the ratio', () => {
    const spec = applyViewportWidth(
      {
        width: 1440,
        height: 900,
        columns: { count: 12, gutter: 24, ratio: '1 1 1 1 1 1 1 1 1 1 1 1' },
        margins: { top: 8, left: 48, right: 48 },
        breakpoints,
      },
      375,
    )
    expect(spec.width).toBe(375)
    expect(spec.columns).toEqual({ count: 4, gutter: 16, ratio: null })
    expect(spec.margins).toEqual({ top: 8, left: 16, right: 16 })
  })
})

describe('legacy layout system conversion', () => {
  it('parses legacy lengths', () => {
    expect(parseLegacyLength('24px')).toEqual({ value: 24, unit: 'px' })
    expect(parseLegacyLength('1.5rem')).toEqual({ value: 1.5, unit: 'rem' })
    expect(parseLegacyLength('8')).toEqual({ value: 8, unit: 'px' })
    expect(parseLegacyLength('5%')).toBeNull()
  })

  it('moves the single web grid and breakpoints into grids', () => {
    const result = normalizeLegacyLayoutSystem({
      name: 'Web',
      gridSpecifications: {
        columns: 12,
        gutterSize: '24px',
        marginSize: '48px',
        maxWidth: '1280px',
        gridImage: 7,
      },
      breakpoints: [
        {
          name: 'Mobile',
          minWidth: 0,
          maxWidth: 639,
          columns: 4,
          gutterSize: '1rem',
          marginSize: '5%',
        },
      ],
      spacingScale: [
        { name: 'sm', value: '8px' },
        { name: 'odd', value: '10%' },
      ],
    })

    expect(result.gridSpecifications).toBeUndefined()
    expect(result.breakpoints).toBeUndefined()
    expect(result.grids).toEqual([
      {
        name: 'Web Grid',
        medium: 'screen',
        width: 1440,
        height: 900,
        unit: 'px',
        columns: { count: 12, gutter: 24 },
        margins: { left: 48, right: 48 },
        maxContentWidth: 1280,
        breakpoints: [
          { name: 'Mobile', minWidth: 0, maxWidth: 639, columns: 4, gutter: 16, margin: undefined },
        ],
      },
    ])
    expect(result.spacingScale).toEqual([
      { name: 'sm', value: 8, unit: 'px' },
      { name: 'odd', value: null, unit: 'px' },
    ])
  })

  it('leaves documents that already use grids untouched', () => {
    const doc = { name: 'New', grids: [{ name: 'A4', medium: 'print' }] }
    expect(normalizeLegacyLayoutSystem(doc)).toEqual(doc)
  })
})
