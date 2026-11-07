import Image from 'next/image'
import type { CSSProperties, ReactNode } from 'react'
import { IconArrowRight } from '@tabler/icons-react'
import { BrandLink } from '@/components/brand/BrandLink'
import { cn } from '@/lib/utils'

// Tiles use fixed light/brand surfaces so brand colors look identical in dark mode
const tint = (percent: number) =>
  `color-mix(in oklch, var(--brand-primary, #6b7280) ${percent}%, white)`

interface HubTileProps {
  href: string
  title: string
  meta?: string
  featured?: boolean
  children: ReactNode
}

export function HubTile({ href, title, meta, featured, children }: HubTileProps) {
  return (
    <BrandLink
      href={href}
      className={cn('group flex flex-col', featured && 'md:col-span-2 lg:row-span-2')}
    >
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-2xl ring-1 ring-black/5 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-lg dark:ring-white/10',
          featured ? 'aspect-[16/9] lg:aspect-auto lg:min-h-[20rem] lg:flex-1' : 'aspect-[4/3]',
        )}
      >
        {children}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <h3 className="text-base font-medium">{title}</h3>
        {meta && <span className="text-xs text-muted-foreground">{meta}</span>}
        <IconArrowRight className="ml-auto h-4 w-4 text-foreground/40 transition-all group-hover:translate-x-0.5 group-hover:[color:var(--brand-primary,var(--primary))]" />
      </div>
    </BrandLink>
  )
}

export function LogoVisual({
  url,
  alt,
  onBrand,
}: {
  url: string
  alt: string
  /** Render on solid brand color (for reversed/white logos) */
  onBrand?: boolean
}) {
  return (
    <div
      className="absolute inset-0"
      style={{ background: onBrand ? 'var(--brand-primary, #111)' : tint(10) }}
    >
      <Image
        src={url}
        alt={alt}
        fill
        sizes="(min-width: 1024px) 66vw, 100vw"
        className="object-contain p-[18%] transition-transform duration-500 group-hover:scale-105"
      />
    </div>
  )
}

export function ColorBlocksVisual({
  colors,
}: {
  colors: Array<{ hex: string; name?: string; colorRatio?: number | null }>
}) {
  const shown = colors.slice(0, 12)
  const split = Math.ceil(shown.length / 2)
  const rows = [shown.slice(0, split), shown.slice(split)].filter((row) => row.length)

  return (
    <div className="absolute inset-0 flex flex-col">
      {rows.map((row, r) => (
        <div key={r} className={cn('flex', r === 0 ? 'flex-[3]' : 'flex-[2]')}>
          {row.map((color, i) => (
            <div
              key={`${color.hex}-${i}`}
              title={color.name || color.hex}
              style={{ flex: Math.max(color.colorRatio ?? 1, 1), backgroundColor: color.hex }}
            />
          ))}
        </div>
      ))}
    </div>
  )
}

export function TypeSpecimenVisual({
  fontFamily,
  googleFontUrl,
}: {
  fontFamily: string
  googleFontUrl?: string | null
}) {
  const fontStyle: CSSProperties = { fontFamily: `"${fontFamily}", serif` }
  return (
    <div
      className="absolute inset-0 flex flex-col justify-end p-6 text-neutral-900"
      style={{ background: tint(18) }}
    >
      {googleFontUrl && <link rel="stylesheet" href={googleFontUrl} precedence="default" />}
      <span className="text-[clamp(4rem,9vw,7rem)] leading-none tracking-tight" style={fontStyle}>
        AaBb
      </span>
      <span className="mt-3 text-sm opacity-60">{fontFamily}</span>
    </div>
  )
}

export function IconsVisual({ icons }: { icons: Array<{ url: string; alt?: string | null }> }) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center gap-[8%] px-[12%]"
      style={{ background: tint(12) }}
    >
      {icons.slice(0, 3).map((icon, i) => (
        <div key={i} className="relative aspect-square w-1/5">
          <Image src={icon.url} alt={icon.alt ?? ''} fill className="object-contain" />
        </div>
      ))}
    </div>
  )
}

export function ImageVisual({ url, alt }: { url: string; alt: string }) {
  return (
    <Image
      src={url}
      alt={alt}
      fill
      sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
      className="object-cover transition-transform duration-500 group-hover:scale-105"
    />
  )
}

export function GridLinesVisual() {
  return (
    <div
      className="absolute inset-0"
      style={{
        backgroundColor: tint(10),
        backgroundImage: `linear-gradient(to right, ${tint(45)} 1px, transparent 1px), linear-gradient(to bottom, ${tint(45)} 1px, transparent 1px)`,
        backgroundSize: '12.5% 16.66%',
      }}
    >
      <div
        className="absolute top-[16.66%] left-[12.5%] h-[50%] w-[37.5%] rounded-sm"
        style={{ background: 'var(--brand-primary, #6b7280)' }}
      />
      <div
        className="absolute top-[16.66%] left-[62.5%] h-[16.66%] w-[25%] rounded-sm"
        style={{ background: tint(55) }}
      />
    </div>
  )
}

export function IconVisual({ icon }: { icon: ReactNode }) {
  return (
    <div
      className="absolute inset-0 flex items-center justify-center [&_svg]:h-14 [&_svg]:w-14"
      style={{ background: tint(14), color: 'var(--brand-primary, #6b7280)' }}
    >
      {icon}
    </div>
  )
}

/** Large stacked words, e.g. voice attributes or brand values */
export function WordsVisual({
  words,
  onBrand,
  contrastColor,
}: {
  words: string[]
  onBrand?: boolean
  contrastColor?: string
}) {
  return (
    <div
      className="absolute inset-0 flex flex-col justify-end p-6"
      style={
        onBrand
          ? { background: 'var(--brand-primary, #111)', color: contrastColor ?? '#ffffff' }
          : { background: tint(18), color: '#171717' }
      }
    >
      {words.slice(0, 5).map((word, i) => (
        <span
          key={`${word}-${i}`}
          className="font-display text-[clamp(1.5rem,2.6vw,2.25rem)] leading-[1.1] font-medium tracking-tight first-letter:uppercase"
        >
          {word}
        </span>
      ))}
    </div>
  )
}
