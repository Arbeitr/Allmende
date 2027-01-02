'use client'

import { useId, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Heading } from '@/components/ui/heading'
import { GridVisualizer, type GridLayers } from '@/components/brand/GridVisualizer'
import {
  applyViewportWidth,
  computeGridGeometry,
  formatNumber,
  gridSpecForMedium,
  hasSides,
  resolveBreakpoint,
  type ResolvedSides,
} from '@/lib/layout/grid-geometry'
import type { LayoutSystem } from '@/payload-types'

type Grid = NonNullable<LayoutSystem['grids']>[number]

const LAYER_KEYS = ['margins', 'columns', 'rows', 'bleed', 'safeZone', 'baseline', 'zones'] as const

export function GridViewer({ grids, headingLevel }: { grids: Grid[]; headingLevel: number }) {
  const t = useTranslations('layouts')
  if (grids.length === 0) return null

  if (grids.length === 1) {
    return <GridPanel grid={grids[0]} headingLevel={headingLevel} />
  }

  const keyOf = (grid: Grid, i: number) => grid.id ?? String(i)

  return (
    <Tabs defaultValue={keyOf(grids[0], 0)}>
      <TabsList className="h-auto flex-wrap justify-start">
        {grids.map((grid, i) => (
          <TabsTrigger key={keyOf(grid, i)} value={keyOf(grid, i)}>
            {grid.name}
            <span className="ml-2 text-xs text-muted-foreground">
              {t(`mediums.${grid.medium}`)}
            </span>
          </TabsTrigger>
        ))}
      </TabsList>
      {grids.map((grid, i) => (
        <TabsContent key={keyOf(grid, i)} value={keyOf(grid, i)} className="mt-6">
          <GridPanel grid={grid} headingLevel={headingLevel} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function GridPanel({ grid, headingLevel }: { grid: Grid; headingLevel: number }) {
  const t = useTranslations('layouts')
  const switchId = useId()

  const baseSpec = useMemo(() => gridSpecForMedium(grid, grid.medium), [grid])
  const breakpoints = baseSpec.breakpoints ?? []
  const hasBreakpoints = breakpoints.length > 0

  // null = the grid at its defined size; a number previews the responsive grid at that width
  const [viewport, setViewport] = useState<number | null>(null)

  const spec = useMemo(
    () => (viewport === null ? baseSpec : applyViewportWidth(baseSpec, viewport)),
    [baseSpec, viewport],
  )
  const geometry = useMemo(() => computeGridGeometry(spec), [spec])
  const available = {
    margins: !!geometry && hasSides(geometry.margins),
    columns: !!geometry && geometry.columns.length > 0,
    rows: !!geometry && geometry.rows.length > 0,
    bleed: !!geometry && hasSides(geometry.bleed),
    safeZone: !!geometry?.safeRect,
    baseline: !!geometry && geometry.baselines.length > 0,
    zones: !!geometry && geometry.zones.length > 0,
  }

  const [layers, setLayers] = useState<GridLayers>(() => ({
    margins: true,
    columns: true,
    // A rows-only grid would otherwise render empty
    rows: !grid.columns?.count,
    bleed: true,
    safeZone: true,
    baseline: false,
    zones: true,
    labels: true,
  }))

  if (!geometry) return null

  const activeBreakpoint = viewport !== null ? resolveBreakpoint(breakpoints, viewport) : null
  const largestMin = Math.max(0, ...breakpoints.map((bp) => bp.minWidth ?? 0))
  const sliderMin = 320
  const sliderMax = Math.max(1920, largestMin + 400, Math.round(grid.width))
  const unit = geometry.unit

  const sidesLabel = (s: ResolvedSides) => {
    const { top, right, bottom, left } = s
    if (top === right && right === bottom && bottom === left) {
      return `${formatNumber(top)} ${unit}`
    }
    return `${formatNumber(top)} · ${formatNumber(right)} · ${formatNumber(bottom)} · ${formatNumber(left)} ${unit}`
  }

  const specs: Array<{ label: string; value: string }> = [
    {
      label: t('format'),
      value: `${formatNumber(geometry.width)} × ${formatNumber(geometry.height)} ${unit}`,
    },
  ]
  if (geometry.columns.length > 0) {
    specs.push({ label: t('columns'), value: `${geometry.columns.length}` })
    if (baseSpec.columns?.ratio && viewport === null) {
      specs.push({ label: t('columnRatio'), value: baseSpec.columns.ratio })
    }
    if (baseSpec.columns?.gutter || spec.columns?.gutter) {
      specs.push({
        label: t('gutter'),
        value: `${formatNumber(Number(spec.columns?.gutter ?? 0))} ${unit}`,
      })
    }
  }
  if (geometry.rows.length > 0) {
    specs.push({ label: t('rows'), value: `${geometry.rows.length}` })
  }
  if (available.margins) specs.push({ label: t('margin'), value: sidesLabel(geometry.margins) })
  if (available.bleed) specs.push({ label: t('bleed'), value: sidesLabel(geometry.bleed) })
  if (geometry.safeRect) {
    specs.push({
      label: t('safeZone'),
      value: sidesLabel({
        top: geometry.safeRect.y,
        right: geometry.width - geometry.safeRect.x - geometry.safeRect.width,
        bottom: geometry.height - geometry.safeRect.y - geometry.safeRect.height,
        left: geometry.safeRect.x,
      }),
    })
  }
  if (baseSpec.baseline?.increment) {
    specs.push({
      label: t('baseline'),
      value: `${formatNumber(baseSpec.baseline.increment)} ${unit}`,
    })
  }
  if (baseSpec.maxContentWidth) {
    specs.push({ label: t('maxWidth'), value: `${formatNumber(baseSpec.maxContentWidth)} ${unit}` })
  }

  const range = (start: number | null | undefined, span: number | null | undefined) => {
    const s = start && start > 0 ? start : 1
    const e = s + (span && span > 0 ? span : 1) - 1
    return s === e ? `${s}` : `${s}–${e}`
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-card p-4">
        <GridVisualizer
          geometry={geometry}
          layers={layers}
          ariaLabel={`${grid.name}: ${formatNumber(geometry.width)} × ${formatNumber(geometry.height)} ${unit}`}
        />
      </div>

      <fieldset className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <legend className="sr-only">{t('showLayers')}</legend>
        <span className="text-sm text-muted-foreground" aria-hidden>
          {t('showLayers')}
        </span>
        {LAYER_KEYS.filter((key) => available[key]).map((key) => (
          <div key={key} className="flex items-center gap-2">
            <Switch
              id={`${switchId}-${key}`}
              checked={layers[key]}
              onCheckedChange={(checked) => setLayers((prev) => ({ ...prev, [key]: checked }))}
            />
            <label htmlFor={`${switchId}-${key}`} className="text-sm">
              {t(`layers.${key}`)}
            </label>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Switch
            id={`${switchId}-labels`}
            checked={layers.labels}
            onCheckedChange={(checked) => setLayers((prev) => ({ ...prev, labels: checked }))}
          />
          <label htmlFor={`${switchId}-labels`} className="text-sm">
            {t('layers.labels')}
          </label>
        </div>
      </fieldset>

      {hasBreakpoints && (
        <div className="space-y-2 rounded-lg border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium">
              {t('previewWidth')}: {Math.round(viewport ?? grid.width)} px
            </span>
            <div className="flex items-center gap-2">
              <Badge variant="outline">
                {t('activeBreakpoint')}: {activeBreakpoint?.name ?? t('noBreakpoint')}
              </Badge>
              {viewport !== null && (
                <Button variant="ghost" size="sm" onClick={() => setViewport(null)}>
                  {t('resetWidth')}
                </Button>
              )}
            </div>
          </div>
          <Slider
            aria-label={t('previewWidth')}
            min={sliderMin}
            max={sliderMax}
            step={1}
            value={[Math.min(Math.max(viewport ?? grid.width, sliderMin), sliderMax)]}
            onValueChange={([value]) => setViewport(value)}
          />
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {specs.map((s) => (
          <div key={s.label} className="rounded-lg border bg-card p-4">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-1 font-mono text-lg font-semibold">{s.value}</dd>
          </div>
        ))}
      </dl>

      {hasBreakpoints && (
        <div>
          <Heading level={headingLevel} className="text-lg font-medium mb-3">
            {t('breakpoints')}
          </Heading>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">Name</th>
                  <th className="text-left py-3 px-4 font-medium">{t('minWidth')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('maxWidth')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('columns')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('gutter')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('margin')}</th>
                </tr>
              </thead>
              <tbody>
                {breakpoints.map((bp, idx) => (
                  <tr
                    key={idx}
                    className={`border-b ${activeBreakpoint === bp ? 'bg-primary/5' : ''}`}
                  >
                    <td className="py-3 px-4 font-medium">{bp.name}</td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.minWidth ? `${bp.minWidth}px` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.maxWidth ? `${bp.maxWidth}px` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm">{bp.columns || '—'}</td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.gutter != null ? `${bp.gutter}px` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.margin != null ? `${bp.margin}px` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {geometry.zones.length > 0 && grid.zones && (
        <div>
          <Heading level={headingLevel} className="text-lg font-medium mb-3">
            {t('zones')}
          </Heading>
          <ul className="space-y-2">
            {grid.zones.map((zone, idx) => (
              <li key={zone.id ?? idx} className="flex items-start gap-3 text-sm">
                <span
                  className="mt-1 size-3 shrink-0 rounded-sm border"
                  style={{ backgroundColor: zone.color ?? '#8b5cf6' }}
                  aria-hidden
                />
                <span>
                  <span className="font-medium">{zone.name}</span>
                  <span className="text-muted-foreground">
                    {' — '}
                    {t('zoneColumns', { range: range(zone.colStart, zone.colSpan) })}
                    {zone.rowStart
                      ? `, ${t('zoneRows', { range: range(zone.rowStart, zone.rowSpan) })}`
                      : ''}
                  </span>
                  {zone.note && <span className="block text-muted-foreground">{zone.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {grid.notes && (
        <div>
          <Heading level={headingLevel} className="text-lg font-medium mb-3">
            {t('notes')}
          </Heading>
          <p className="text-sm text-muted-foreground whitespace-pre-line">{grid.notes}</p>
        </div>
      )}
    </div>
  )
}
