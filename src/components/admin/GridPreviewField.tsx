'use client'

import { useFormFields } from '@payloadcms/ui'
import type { UIFieldClientComponent } from 'payload'
import { GridVisualizer } from '@/components/brand/GridVisualizer'
import { computeGridGeometry, gridSpecForMedium, type GridSpec } from '@/lib/layout/grid-geometry'
import type { GridMedium } from '@/lib/layout/grid-presets'

type Tree = Record<string, unknown>

// Form state is flat ("grids.0.zones.1.name"); rebuild the nested row.
// Array fields also carry a scalar row count under their own key ("grids.0.zones"), which must not win.
function unflatten(entries: Array<[string, unknown]>): Tree {
  const root: Tree = {}
  for (const [key, value] of entries) {
    const parts = key.split('.')
    let node = root
    parts.forEach((part, i) => {
      const existing = node[part]
      const isObject = typeof existing === 'object' && existing !== null
      if (i === parts.length - 1) {
        if (!isObject) node[part] = value
      } else {
        node = (isObject ? existing : (node[part] = {})) as Tree
      }
    })
  }
  return root
}

const asArray = (v: unknown): Tree[] => {
  if (!v || typeof v !== 'object') return []
  return Object.keys(v)
    .filter((k) => /^\d+$/.test(k))
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => (v as Record<string, Tree>)[k])
}

const toNum = (v: unknown): number | null => {
  if (v === '' || v === null || v === undefined) return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

const sides = (v: unknown) => {
  const t = (v ?? {}) as Tree
  return { top: toNum(t.top), right: toNum(t.right), bottom: toNum(t.bottom), left: toNum(t.left) }
}

function toSpec(row: Tree): { spec: GridSpec; medium: GridMedium } {
  const columns = (row.columns ?? {}) as Tree
  const rows = (row.rows ?? {}) as Tree
  const baseline = (row.baseline ?? {}) as Tree
  return {
    medium: (row.medium as GridMedium) ?? 'screen',
    spec: {
      width: toNum(row.width),
      height: toNum(row.height),
      unit: (row.unit as GridSpec['unit']) ?? 'px',
      columns: {
        count: toNum(columns.count),
        gutter: toNum(columns.gutter),
        ratio: typeof columns.ratio === 'string' ? columns.ratio : null,
      },
      rows: { count: toNum(rows.count), gutter: toNum(rows.gutter) },
      margins: sides(row.margins),
      bleed: sides(row.bleed),
      safeZone: sides(row.safeZone),
      baseline: { increment: toNum(baseline.increment), offset: toNum(baseline.offset) },
      maxContentWidth: toNum(row.maxContentWidth),
      zones: asArray(row.zones).map((z) => ({
        name: typeof z.name === 'string' ? z.name : null,
        color: typeof z.color === 'string' && z.color ? z.color : null,
        colStart: toNum(z.colStart),
        colSpan: toNum(z.colSpan),
        rowStart: toNum(z.rowStart),
        rowSpan: toNum(z.rowSpan),
      })),
    },
  }
}

export const GridPreviewField: UIFieldClientComponent = ({ path }) => {
  const rowPath = path.replace(/\.[^.]+$/, '')

  // Selecting a string keeps re-renders limited to changes inside this grid row
  const serialized = useFormFields(([fields]) => {
    const prefix = `${rowPath}.`
    const entries: Array<[string, unknown]> = []
    for (const [key, field] of Object.entries(fields)) {
      if (key.startsWith(prefix) && !key.startsWith(`${prefix}breakpoints`)) {
        entries.push([key.slice(prefix.length), field?.value])
      }
    }
    return JSON.stringify(entries)
  })

  const { spec, medium } = toSpec(unflatten(JSON.parse(serialized) as Array<[string, unknown]>))
  const geometry = computeGridGeometry(gridSpecForMedium(spec, medium))

  return (
    <div
      style={{
        position: 'sticky',
        top: 'calc(var(--base) * 3)',
        zIndex: 1,
        margin: 'calc(var(--base) * 0.5) 0 var(--base)',
        padding: 'var(--base)',
        border: '1px solid var(--theme-elevation-150)',
        borderRadius: 'var(--style-radius-m, 4px)',
        background: 'var(--theme-elevation-50)',
      }}
    >
      <div
        style={{ fontSize: '12px', color: 'var(--theme-text-dim, #6b7280)', marginBottom: '8px' }}
      >
        Live preview
      </div>
      {geometry ? (
        <GridVisualizer geometry={geometry} maxHeight="360px" ariaLabel="Grid preview" />
      ) : (
        <p style={{ fontSize: '13px', color: 'var(--theme-text-dim, #6b7280)', margin: 0 }}>
          Enter width and height to see the grid.
        </p>
      )}
    </div>
  )
}
