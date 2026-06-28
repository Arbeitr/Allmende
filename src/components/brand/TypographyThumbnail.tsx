interface TypographySpec {
  fontFamily: string
  category: string
  googleFontUrl?: string | null
}

interface TypographyThumbnailProps {
  specs: TypographySpec[]
}

export function TypographyThumbnail({ specs }: TypographyThumbnailProps) {
  // Prefer a heading or display spec as the specimen
  const primary =
    specs.find((s) => s.category === 'heading' || s.category === 'display') ?? specs[0]

  if (!primary) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-muted">
        <span className="text-xs text-muted-foreground">No fonts</span>
      </div>
    )
  }

  return (
    <div className="flex h-full w-full flex-col items-start justify-center bg-muted px-6">
      {/* eslint-disable-next-line @next/next/no-page-custom-font */}
      {primary.googleFontUrl && <link rel="stylesheet" href={primary.googleFontUrl} />}

      <p
        className="text-5xl font-bold leading-none tracking-tight text-foreground"
        style={{ fontFamily: `${primary.fontFamily}, serif` }}
      >
        Aa
      </p>
      <p
        className="mt-1 text-xl text-foreground/60"
        style={{ fontFamily: `${primary.fontFamily}, serif` }}
      >
        Bb Cc Dd
      </p>
      <div className="mt-3 flex items-center gap-2">
        <span className="text-xs font-medium text-foreground/80">{primary.fontFamily}</span>
        <span className="rounded-full bg-background/70 px-2 py-0.5 text-xs capitalize text-muted-foreground">
          {primary.category}
        </span>
      </div>
    </div>
  )
}
