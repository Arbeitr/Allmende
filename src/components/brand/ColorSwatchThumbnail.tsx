/**
 * ColorSwatchThumbnail - Dynamic thumbnail showing first colors from a palette
 * Used on the brand hub page to preview color palettes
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
  maxColors = 5,
  className = '',
}: ColorSwatchThumbnailProps) {
  const displayColors = colors.slice(0, maxColors)
  const remainingCount = colors.length - maxColors

  if (displayColors.length === 0) {
    return (
      <div className={`flex h-full w-full items-center justify-center bg-muted ${className}`}>
        <span className="text-xs text-muted-foreground">No colors</span>
      </div>
    )
  }

  return (
    <div className={`grid h-full w-full grid-cols-5 gap-0.5 overflow-hidden rounded-md ${className}`}>
      {displayColors.map((color, index) => (
        <div
          key={`${color.hex}-${index}`}
          className="relative aspect-square w-full"
          style={{ backgroundColor: color.hex }}
          title={color.name || color.hex}
        />
      ))}
      {/* Fill remaining slots with transparent placeholders */}
      {Array.from({ length: Math.max(0, maxColors - displayColors.length) }).map((_, index) => (
        <div
          key={`empty-${index}`}
          className="aspect-square w-full bg-muted/30"
        />
      ))}
      {remainingCount > 0 && (
        <div className="absolute bottom-1 right-1 rounded bg-background/80 px-1 text-xs font-medium">
          +{remainingCount}
        </div>
      )}
    </div>
  )
}
