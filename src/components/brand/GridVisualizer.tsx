import { formatNumber, hasSides, type GridGeometry, type Rect } from '@/lib/layout/grid-geometry'

export interface GridLayers {
  margins: boolean
  columns: boolean
  rows: boolean
  bleed: boolean
  safeZone: boolean
  baseline: boolean
  zones: boolean
  labels: boolean
}

export const ALL_GRID_LAYERS: GridLayers = {
  margins: true,
  columns: true,
  rows: true,
  bleed: true,
  safeZone: true,
  baseline: true,
  zones: true,
  labels: true,
}

// Explicit colours instead of classes so the same SVG renders in the admin panel and the frontend
export const GRID_COLORS = {
  trim: '#111827',
  page: '#ffffff',
  bleed: '#f43f5e',
  safe: '#16a34a',
  margin: '#64748b',
  column: '#3b82f6',
  row: '#f59e0b',
  baseline: '#d946ef',
  label: '#1f2937',
  zoneFallback: '#8b5cf6',
}

interface GridVisualizerProps {
  geometry: GridGeometry
  layers?: GridLayers
  ariaLabel?: string
  maxHeight?: string
}

const rectProps = (r: Rect) => ({ x: r.x, y: r.y, width: r.width, height: r.height })

export function GridVisualizer({
  geometry: g,
  layers = ALL_GRID_LAYERS,
  ariaLabel,
  maxHeight = '70vh',
}: GridVisualizerProps) {
  const longest = Math.max(g.bleedRect.width, g.bleedRect.height)
  const fontSize = longest / 48
  const stroke = 1
  const pad = layers.labels ? fontSize * 3 : fontSize

  const viewBox = [
    g.bleedRect.x - pad,
    g.bleedRect.y - pad,
    g.bleedRect.width + pad * 2,
    g.bleedRect.height + pad * 2,
  ]
  const unit = g.unit

  // Skip labels that would not fit inside the band they annotate
  const fits = (band: number) => band >= fontSize * 1.3

  const showBleed = layers.bleed && hasSides(g.bleed)
  const showMargins = layers.margins && hasSides(g.margins)
  const trimBottom = g.trim.y + g.trim.height
  const trimRight = g.trim.x + g.trim.width

  return (
    <svg
      viewBox={viewBox.join(' ')}
      role="img"
      aria-label={ariaLabel}
      preserveAspectRatio="xMidYMid meet"
      style={{ display: 'block', width: '100%', height: 'auto', maxHeight }}
      fontFamily="ui-sans-serif, system-ui, sans-serif"
    >
      {ariaLabel && <title>{ariaLabel}</title>}

      {showBleed && (
        <rect
          {...rectProps(g.bleedRect)}
          fill={GRID_COLORS.bleed}
          fillOpacity={0.18}
          stroke={GRID_COLORS.bleed}
          strokeOpacity={0.7}
          strokeWidth={stroke}
          strokeDasharray="4 3"
          vectorEffect="non-scaling-stroke"
        />
      )}

      <rect
        {...rectProps(g.trim)}
        fill={GRID_COLORS.page}
        stroke={GRID_COLORS.trim}
        strokeWidth={stroke}
        vectorEffect="non-scaling-stroke"
      />

      {showMargins && (
        // Even-odd fill leaves the content area clear so only the margins are tinted
        <path
          d={`M${g.trim.x} ${g.trim.y}h${g.trim.width}v${g.trim.height}h${-g.trim.width}z M${g.content.x} ${g.content.y}h${g.content.width}v${g.content.height}h${-g.content.width}z`}
          fillRule="evenodd"
          fill={GRID_COLORS.margin}
          fillOpacity={0.14}
        />
      )}

      {layers.rows &&
        g.rows.map((r, i) => (
          <rect key={`row-${i}`} {...rectProps(r)} fill={GRID_COLORS.row} fillOpacity={0.16} />
        ))}

      {layers.columns &&
        g.columns.map((c, i) => (
          <rect key={`col-${i}`} {...rectProps(c)} fill={GRID_COLORS.column} fillOpacity={0.16} />
        ))}

      {layers.baseline &&
        g.baselines.map((y, i) => (
          <line
            key={`bl-${i}`}
            x1={g.content.x}
            x2={g.content.x + g.content.width}
            y1={y}
            y2={y}
            stroke={GRID_COLORS.baseline}
            strokeOpacity={0.55}
            strokeWidth={stroke}
            vectorEffect="non-scaling-stroke"
          />
        ))}

      {layers.zones &&
        g.zones.map((z, i) => {
          const color = z.color ?? GRID_COLORS.zoneFallback
          const clipId = `grid-zone-clip-${i}-${Math.round(z.rect.x)}-${Math.round(z.rect.y)}`
          return (
            <g key={`zone-${i}`}>
              <clipPath id={clipId}>
                <rect {...rectProps(z.rect)} />
              </clipPath>
              <rect
                {...rectProps(z.rect)}
                fill={color}
                fillOpacity={0.3}
                stroke={color}
                strokeWidth={stroke * 1.5}
                vectorEffect="non-scaling-stroke"
              />
              {z.name && (
                <text
                  x={z.rect.x + z.rect.width / 2}
                  y={z.rect.y + z.rect.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={fontSize}
                  fontWeight={600}
                  fill={GRID_COLORS.label}
                  clipPath={`url(#${clipId})`}
                >
                  {z.name}
                </text>
              )}
            </g>
          )
        })}

      {layers.safeZone && g.safeRect && (
        <rect
          {...rectProps(g.safeRect)}
          fill="none"
          stroke={GRID_COLORS.safe}
          strokeWidth={stroke * 1.5}
          strokeDasharray="6 4"
          vectorEffect="non-scaling-stroke"
        />
      )}

      {layers.labels && (
        <g fontSize={fontSize} fill={GRID_COLORS.label} textAnchor="middle">
          <text x={g.trim.x + g.trim.width / 2} y={g.bleedRect.y - fontSize * 0.8}>
            {`${formatNumber(g.width)} ${unit}`}
          </text>
          <text
            textAnchor="middle"
            transform={`translate(${g.bleedRect.x - fontSize * 0.8} ${g.trim.y + g.trim.height / 2}) rotate(-90)`}
          >
            {`${formatNumber(g.height)} ${unit}`}
          </text>

          {showMargins && (
            <g fillOpacity={0.85}>
              {fits(g.margins.top) && (
                <text
                  x={g.trim.x + g.trim.width / 2}
                  y={g.margins.top / 2}
                  dominantBaseline="middle"
                >
                  {formatNumber(g.margins.top)}
                </text>
              )}
              {fits(g.margins.bottom) && (
                <text
                  x={g.trim.x + g.trim.width / 2}
                  y={trimBottom - g.margins.bottom / 2}
                  dominantBaseline="middle"
                >
                  {formatNumber(g.margins.bottom)}
                </text>
              )}
              {g.margins.left > fontSize * 2.5 && (
                <text
                  x={g.margins.left / 2}
                  y={g.trim.y + g.trim.height / 2}
                  dominantBaseline="middle"
                >
                  {formatNumber(g.margins.left)}
                </text>
              )}
              {g.margins.right > fontSize * 2.5 && (
                <text
                  x={trimRight - g.margins.right / 2}
                  y={g.trim.y + g.trim.height / 2}
                  dominantBaseline="middle"
                >
                  {formatNumber(g.margins.right)}
                </text>
              )}
            </g>
          )}

          {showBleed && fits(g.bleed.top) && (
            <text
              x={g.trim.x + g.trim.width / 2}
              y={-g.bleed.top / 2}
              dominantBaseline="middle"
              fill={GRID_COLORS.bleed}
            >
              {`${formatNumber(g.bleed.top)} bleed`}
            </text>
          )}

          {layers.columns && g.columns[0] && g.columns[0].width > fontSize * 3 && (
            <text
              x={g.columns[0].x + g.columns[0].width / 2}
              y={g.content.y + fontSize * 1.3}
              fill={GRID_COLORS.column}
              fontWeight={600}
            >
              {formatNumber(g.columns[0].width)}
            </text>
          )}
        </g>
      )}
    </svg>
  )
}
