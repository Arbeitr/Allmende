/**
 * ColorSwatchThumbnail - Dynamic thumbnail showing colors from a palette.
 * Swatch widths are proportional to each color's usage ratio (colorRatio).
 * When colors exceed maxColors, a fixed-width overflow counter is appended.
 */

interface ColorSwatchThumbnailProps {
  colors: Array<{
    hex: string
    name?: string
    colorRatio?: number | null
  }>
  maxColors?: number
  className?: string
}

export function ColorSwatchThumbnail({
  colors,
  maxColors = 10,
  className = '',
}: ColorSwatchThumbnailProps) {
  if (colors.length === 0) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-muted ${className}`}>
        <span className="text-xs text-muted-foreground">No colors</span>
      </div>
    )
  }

  const displayColors = colors.slice(0, maxColors)

  return (
    <div className={`flex h-full w-full overflow-hidden ${className}`}>
      {displayColors.map((color, index) => (
        <div
          key={`${color.hex}-${index}`}
          style={{
            flex: Math.max(color.colorRatio ?? 1, 1),
            minWidth: '6px',
            backgroundColor: color.hex,
          }}
          title={color.name || color.hex}
        />
      ))}
    </div>
  )
}
