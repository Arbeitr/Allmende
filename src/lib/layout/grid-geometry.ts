import { MEDIA_WITH_BLEED, type GridMedium, type GridUnit } from './grid-presets'

type Num = number | null | undefined

export interface Sides {
  top?: Num
  right?: Num
  bottom?: Num
  left?: Num
}

export interface GridZoneSpec {
  name?: string | null
  color?: string | null
  colStart?: Num
  colSpan?: Num
  rowStart?: Num
  rowSpan?: Num
  note?: string | null
}

export interface GridBreakpointSpec {
  name?: string | null
  minWidth?: Num
  maxWidth?: Num
  columns?: Num
  gutter?: Num
  margin?: Num
}

export interface GridSpec {
  width?: Num
  height?: Num
  unit?: GridUnit | null
  columns?: { count?: Num; gutter?: Num; ratio?: string | null } | null
  rows?: { count?: Num; gutter?: Num } | null
  margins?: Sides | null
  bleed?: Sides | null
  safeZone?: Sides | null
  baseline?: { increment?: Num; offset?: Num } | null
  maxContentWidth?: Num
  breakpoints?: GridBreakpointSpec[] | null
  zones?: GridZoneSpec[] | null
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface ResolvedSides {
  top: number
  right: number
  bottom: number
  left: number
}

export interface GridZoneGeometry {
  name: string
  color: string | null
  note: string | null
  rect: Rect
}

export interface GridGeometry {
  unit: GridUnit
  width: number
  height: number
  /** Trim size rectangle, always at the origin */
  trim: Rect
  /** Trim size extended by the bleed */
  bleedRect: Rect
  bleed: ResolvedSides
  margins: ResolvedSides
  /** Trim size inset by the safe zone; null when no safe zone is defined */
  safeRect: Rect | null
  /** Area the columns and rows are laid out in */
  content: Rect
  columns: Rect[]
  rows: Rect[]
  /** Absolute y positions of the baseline grid lines */
  baselines: number[]
  zones: GridZoneGeometry[]
}

const MAX_BASELINES = 600

const num = (v: Num): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)

const sides = (s: Sides | null | undefined): ResolvedSides => ({
  top: num(s?.top),
  right: num(s?.right),
  bottom: num(s?.bottom),
  left: num(s?.left),
})

export const hasSides = (s: ResolvedSides): boolean => s.top + s.right + s.bottom + s.left > 0

/** Parses "2 1 1" / "2:1:1" / "2,1,1" into weights; null if invalid or the count differs. */
export function parseColumnRatio(ratio: string | null | undefined, count: number): number[] | null {
  if (!ratio || !ratio.trim()) return null
  const parts = ratio
    .trim()
    .split(/[\s:,]+/)
    .filter(Boolean)
  if (parts.length !== count) return null
  const weights = parts.map(Number)
  return weights.every((w) => Number.isFinite(w) && w > 0) ? weights : null
}

/** Splits `total` into `count` tracks separated by `gutter`, optionally weighted. */
function splitTracks(
  start: number,
  total: number,
  count: number,
  gutter: number,
  weights: number[] | null,
): { pos: number; size: number }[] {
  if (count < 1 || total <= 0) return []
  const available = Math.max(total - gutter * (count - 1), 0)
  const sum = weights ? weights.reduce((a, b) => a + b, 0) : count
  const tracks: { pos: number; size: number }[] = []
  let cursor = start
  for (let i = 0; i < count; i++) {
    const size = (available * (weights ? weights[i] : 1)) / sum
    tracks.push({ pos: cursor, size })
    cursor += size + gutter
  }
  return tracks
}

const clampSpan = (start: Num, span: Num, count: number): [number, number] => {
  const s = Math.min(Math.max(Math.floor(num(start)) || 1, 1), count)
  const len = Math.min(Math.max(Math.floor(num(span)) || 1, 1), count - s + 1)
  return [s, len]
}

/** Returns null when the grid has no usable page size. */
export function computeGridGeometry(spec: GridSpec): GridGeometry | null {
  const width = num(spec.width)
  const height = num(spec.height)
  if (!width || !height) return null

  const unit: GridUnit = spec.unit ?? 'px'
  const bleed = sides(spec.bleed)
  const margins = sides(spec.margins)
  const safe = sides(spec.safeZone)

  const trim: Rect = { x: 0, y: 0, width, height }
  const bleedRect: Rect = {
    x: -bleed.left,
    y: -bleed.top,
    width: width + bleed.left + bleed.right,
    height: height + bleed.top + bleed.bottom,
  }
  const safeRect: Rect | null = hasSides(safe)
    ? {
        x: safe.left,
        y: safe.top,
        width: Math.max(width - safe.left - safe.right, 0),
        height: Math.max(height - safe.top - safe.bottom, 0),
      }
    : null

  // A max content width centres the grid on wide pages without shrinking the margins
  const maxContent = num(spec.maxContentWidth)
  let marginLeft = margins.left
  let marginRight = margins.right
  if (maxContent > 0 && width - marginLeft - marginRight > maxContent) {
    marginLeft = marginRight = (width - maxContent) / 2
  }

  const content: Rect = {
    x: marginLeft,
    y: margins.top,
    width: Math.max(width - marginLeft - marginRight, 0),
    height: Math.max(height - margins.top - margins.bottom, 0),
  }

  const colCount = Math.floor(num(spec.columns?.count))
  const colGutter = num(spec.columns?.gutter)
  const colTracks = splitTracks(
    content.x,
    content.width,
    colCount,
    colGutter,
    parseColumnRatio(spec.columns?.ratio, colCount),
  )
  const columns: Rect[] = colTracks.map((t) => ({
    x: t.pos,
    y: content.y,
    width: t.size,
    height: content.height,
  }))

  const rowCount = Math.floor(num(spec.rows?.count))
  const rowTracks = splitTracks(content.y, content.height, rowCount, num(spec.rows?.gutter), null)
  const rows: Rect[] = rowTracks.map((t) => ({
    x: content.x,
    y: t.pos,
    width: content.width,
    height: t.size,
  }))

  const baselines: number[] = []
  const increment = num(spec.baseline?.increment)
  if (increment > 0) {
    const end = content.y + content.height
    for (
      let y = content.y + num(spec.baseline?.offset);
      y <= end + 1e-6 && baselines.length < MAX_BASELINES;
      y += increment
    ) {
      baselines.push(y)
    }
  }

  const zones: GridZoneGeometry[] = (spec.zones ?? []).map((z) => {
    let x = content.x
    let zoneWidth = content.width
    if (columns.length > 0) {
      const [start, span] = clampSpan(z.colStart, z.colSpan, columns.length)
      const first = columns[start - 1]
      const last = columns[start + span - 2]
      x = first.x
      zoneWidth = last.x + last.width - first.x
    }

    let y = content.y
    let zoneHeight = content.height
    if (rows.length > 0 && num(z.rowStart) > 0) {
      const [start, span] = clampSpan(z.rowStart, z.rowSpan, rows.length)
      const first = rows[start - 1]
      const last = rows[start + span - 2]
      y = first.y
      zoneHeight = last.y + last.height - first.y
    }

    return {
      name: z.name ?? '',
      color: z.color ?? null,
      note: z.note ?? null,
      rect: { x, y, width: zoneWidth, height: zoneHeight },
    }
  })

  return {
    unit,
    width,
    height,
    trim,
    bleedRect,
    bleed,
    margins: { ...margins, left: marginLeft, right: marginRight },
    safeRect,
    content,
    columns,
    rows,
    baselines,
    zones,
  }
}

/** The breakpoint that applies at `viewportWidth`; the one with the highest min width wins. */
export function resolveBreakpoint(
  breakpoints: GridBreakpointSpec[] | null | undefined,
  viewportWidth: number,
): GridBreakpointSpec | null {
  let match: GridBreakpointSpec | null = null
  for (const bp of breakpoints ?? []) {
    const min = num(bp.minWidth)
    const max = num(bp.maxWidth)
    if (viewportWidth < min || (max > 0 && viewportWidth > max)) continue
    if (!match || min >= num(match.minWidth)) match = bp
  }
  return match
}

/** The grid as it looks at `viewportWidth`; breakpoint overrides replace columns, gutter and margins. */
export function applyViewportWidth(spec: GridSpec, viewportWidth: number): GridSpec {
  const bp = resolveBreakpoint(spec.breakpoints, viewportWidth)
  const margin = bp && bp.margin != null ? num(bp.margin) : null
  return {
    ...spec,
    width: viewportWidth,
    columns: bp
      ? {
          count: bp.columns ?? spec.columns?.count,
          gutter: bp.gutter ?? spec.columns?.gutter,
          // A ratio belongs to the base column count only
          ratio: null,
        }
      : spec.columns,
    margins: margin !== null ? { ...spec.margins, left: margin, right: margin } : spec.margins,
  }
}

/** Drops values that stay in the database but are hidden for the grid's medium in the admin. */
export function gridSpecForMedium<T extends GridSpec>(
  spec: T,
  medium: GridMedium | null | undefined,
): T {
  const m = medium ?? 'screen'
  return {
    ...spec,
    bleed: MEDIA_WITH_BLEED.includes(m) ? spec.bleed : null,
    breakpoints: m === 'screen' ? spec.breakpoints : null,
    maxContentWidth: m === 'screen' ? spec.maxContentWidth : null,
  }
}

/** Compact number for labels: at most two decimals, no trailing zeros. */
export const formatNumber = (n: number): string => `${Math.round(n * 100) / 100}`
