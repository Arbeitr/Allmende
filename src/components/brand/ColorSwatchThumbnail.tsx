/**
 * ColorSwatchThumbnail - Dynamic thumbnail showing colors from a palette.
 * Auto-scales the grid to maximize use of the card area.
 * When colors exceed maxColors, the last cell becomes an overflow counter.
 */

interface ColorSwatchThumbnailProps {
  colors: Array<{
    hex: string
    name?: string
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

  const hasOverflow = colors.length > maxColors
  // When overflow, reserve the last slot for the counter cell
  const displayColors = hasOverflow ? colors.slice(0, maxColors - 1) : colors
  const overflowCount = hasOverflow ? colors.length - (maxColors - 1) : 0
  const cellCount = displayColors.length + (hasOverflow ? 1 : 0)

  // Compute column count to best fill a ~4:3 container with equal cells
  const cols = Math.max(1, Math.ceil(Math.sqrt(cellCount * (4 / 3))))

  return (
    <div
      className={`h-full w-full gap-0.5 overflow-hidden ${className}`}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridAutoRows: '1fr',
      }}
    >
      {displayColors.map((color, index) => (
        <div
          key={`${color.hex}-${index}`}
          style={{ backgroundColor: color.hex }}
          title={color.name || color.hex}
        />
      ))}
      {hasOverflow && (
        <div className="flex items-center justify-center bg-muted text-xs font-medium text-muted-foreground">
          +{overflowCount}
        </div>
      )}
    </div>
  )
}
