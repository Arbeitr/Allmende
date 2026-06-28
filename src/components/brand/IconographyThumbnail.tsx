import Image from 'next/image'

interface IconExample {
  file?: {
    url?: string | null
    alt?: string | null
  } | null
}

interface IconographyThumbnailProps {
  examples: IconExample[]
}

export function IconographyThumbnail({ examples }: IconographyThumbnailProps) {
  // Show up to 4 icons in a 2×2 grid
  const cells = Array.from({ length: 4 }, (_, i) => examples[i] ?? null)

  return (
    <div className="grid h-full w-full grid-cols-2 bg-muted">
      {cells.map((icon, i) => (
        <div
          key={i}
          className="flex items-center justify-center p-4"
          style={{
            borderRight: i % 2 === 0 ? '1px solid var(--border)' : undefined,
            borderBottom: i < 2 ? '1px solid var(--border)' : undefined,
          }}
        >
          {icon?.file?.url ? (
            <div className="relative h-8 w-8 opacity-60">
              <Image
                src={icon.file.url}
                alt={icon.file.alt ?? ''}
                fill
                className="object-contain"
              />
            </div>
          ) : (
            <div className="h-8 w-8 rounded border border-dashed border-border/50" />
          )}
        </div>
      ))}
    </div>
  )
}
