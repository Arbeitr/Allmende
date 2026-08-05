'use client'

import { useLayoutEffect, useRef } from 'react'
import Image from 'next/image'
import type { Moodboard, Media, ColorPalette, LogoSet } from '@/payload-types'

type Item = NonNullable<Moodboard['items']>[number]

const sizeClasses: Record<string, string> = {
  small: 'col-span-1 row-span-1',
  medium: 'col-span-2 row-span-1',
  large: 'col-span-2 row-span-2',
}

const mobileSizeClasses: Record<string, string> = {
  small: 'col-span-1 row-span-1',
  medium: 'col-span-1 row-span-1',
  large: 'col-span-1 row-span-1',
}

function ImageCell({ item }: { item: Item }) {
  const media = typeof item.media === 'object' ? (item.media as Media) : null
  if (!media?.url) return null

  return (
    <article className="group relative overflow-hidden h-full">
      <Image
        src={media.url}
        alt={media.alt ?? item.caption ?? ''}
        fill
        className="object-cover"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
      {item.caption && (
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 motion-safe:transition-transform duration-150 bg-black/60 px-3 py-2 text-xs text-white">
          {item.caption}
        </div>
      )}
    </article>
  )
}

function ColorCell({ item }: { item: Item }) {
  const palette = typeof item.colorPalette === 'object' ? (item.colorPalette as ColorPalette) : null
  if (!palette) return null

  const colors = palette.colors ?? []
  const colorId = item.colorId

  // Single color highlight
  const selectedColor = colorId ? (colors.find((c) => c.id === colorId) ?? null) : null
  if (selectedColor) {
    const color = selectedColor
    return (
      <article
        className="rounded-[3px] ring-1 ring-black/10 overflow-hidden h-full flex flex-col"
        role="img"
        aria-label={`${color.name} — ${color.hex}`}
      >
        <div className="flex-1 min-h-0" style={{ backgroundColor: color.hex }} />
        <div className="bg-white px-3 py-2.5 border-t border-black/[0.08]">
          <div className="font-medium text-sm leading-tight">{color.name}</div>
          <div className="text-xs text-muted-foreground font-mono mt-0.5">{color.hex}</div>
          {item.caption && <div className="mt-1 text-xs text-muted-foreground">{item.caption}</div>}
        </div>
      </article>
    )
  }

  // Full palette strip
  const displayColors = colors.slice(0, 7)
  const remaining = colors.length - 7

  return (
    <article
      className="rounded-[3px] ring-1 ring-black/10 overflow-hidden h-full flex flex-col"
      role="img"
      aria-label={palette.name}
    >
      <div className="flex flex-1 min-h-0">
        {displayColors.map((color, i) => (
          <div
            key={i}
            className="flex-1 relative"
            style={{ backgroundColor: color.hex }}
            title={`${color.name}: ${color.hex}`}
          />
        ))}
        {remaining > 0 && (
          <div className="flex-none w-8 flex items-center justify-center bg-white text-[10px] text-muted-foreground font-medium">
            +{remaining}
          </div>
        )}
      </div>
      <div className="bg-white px-3 py-2.5 border-t border-black/[0.08]">
        <div className="font-medium text-sm leading-tight">{palette.name}</div>
        {item.caption && <div className="text-xs text-muted-foreground mt-0.5">{item.caption}</div>}
      </div>
    </article>
  )
}

function LogoCell({ item }: { item: Item }) {
  const logoSet = typeof item.logo === 'object' ? (item.logo as LogoSet) : null
  if (!logoSet) return null

  const svgMedia =
    logoSet.files?.svg && typeof logoSet.files.svg === 'object'
      ? (logoSet.files.svg as Media)
      : null
  const pngMedia =
    logoSet.files?.png && typeof logoSet.files.png === 'object'
      ? (logoSet.files.png as Media)
      : null
  const logoMedia = svgMedia ?? pngMedia

  if (!logoMedia?.url) return null

  return (
    <article className="group relative overflow-hidden h-full flex items-center justify-center">
      <Image
        src={logoMedia.url}
        alt={logoMedia.alt ?? logoSet.name ?? ''}
        fill
        className="object-contain p-6"
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      />
      {item.caption && (
        <div className="absolute inset-x-0 bottom-0 translate-y-full group-hover:translate-y-0 motion-safe:transition-transform duration-150 bg-black/60 px-3 py-2 text-xs text-white">
          {item.caption}
        </div>
      )}
    </article>
  )
}

function FitText({
  children,
  singleLine = false,
  maxFontSize = 300,
  className,
}: {
  children: string
  singleLine?: boolean
  maxFontSize?: number
  className?: string
}) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const elRef = useRef<HTMLParagraphElement>(null)

  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const el = elRef.current
    if (!wrap || !el) return

    const fit = () => {
      let lo = 8
      let hi = maxFontSize
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1
        el.style.fontSize = `${mid}px`
        const overflows =
          el.scrollWidth > wrap.clientWidth + 1 ||
          el.scrollHeight > wrap.clientHeight + 1
        if (overflows) hi = mid
        else lo = mid
      }
      el.style.fontSize = `${lo}px`
    }

    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [children, singleLine, maxFontSize])

  return (
    <div ref={wrapRef} className="flex-1 min-h-0 min-w-0 overflow-hidden">
      <p
        ref={elRef}
        className={className}
        style={{ whiteSpace: singleLine ? 'nowrap' : 'normal' }}
      >
        {children}
      </p>
    </div>
  )
}

function TextCell({ item }: { item: Item }) {
  const style = item.textStyle ?? 'body'
  const text = item.textContent ?? ''

  if (style === 'heading') {
    return (
      <article className="overflow-hidden h-full flex flex-col justify-end p-5 gap-2">
        <FitText singleLine maxFontSize={88} className="font-black tracking-tighter leading-none text-foreground">
          {text}
        </FitText>
        {item.caption && (
          <p className="shrink-0 text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">
            {item.caption}
          </p>
        )}
      </article>
    )
  }

  if (style === 'quote') {
    return (
      <article className="overflow-hidden h-full relative flex flex-col justify-center p-5 pt-8">
        <span
          aria-hidden
          className="absolute top-[-1rem] left-3 text-[10rem] leading-none font-serif select-none text-foreground/[0.07]"
        >
          &ldquo;
        </span>
        <FitText maxFontSize={60} className="font-light italic leading-relaxed text-foreground">
          {text}
        </FitText>
        {item.caption && (
          <p className="shrink-0 mt-3 text-xs text-muted-foreground not-italic">
            &mdash;&nbsp;{item.caption}
          </p>
        )}
      </article>
    )
  }

  // body
  return (
    <article className="overflow-hidden h-full flex flex-col p-5">
      {item.caption && (
        <p className="shrink-0 text-[10px] uppercase tracking-widest text-muted-foreground font-medium mb-3">
          {item.caption}
        </p>
      )}
      <p className="text-sm leading-relaxed text-foreground">{text}</p>
    </article>
  )
}

function MoodboardCell({ item }: { item: Item }) {
  switch (item.itemType) {
    case 'image':
      return <ImageCell item={item} />
    case 'colorPalette':
      return <ColorCell item={item} />
    case 'logo':
      return <LogoCell item={item} />
    case 'text':
      return <TextCell item={item} />
    default:
      return null
  }
}

export function MoodboardGrid({ items }: { items: NonNullable<Moodboard['items']> }) {
  if (items.length === 0) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        No items in this moodboard yet.
      </div>
    )
  }

  return (
    <section
      aria-label="Moodboard"
      className={['grid auto-rows-[240px] gap-3', 'grid-cols-2', 'sm:grid-cols-4'].join(' ')}
    >
      {items.map((item) => {
        const size = item.size ?? 'medium'
        const mobileClass = mobileSizeClasses[size] ?? mobileSizeClasses.medium
        const desktopClass = sizeClasses[size] ?? sizeClasses.medium

        return (
          <div key={item.id} className={`${mobileClass} sm:${desktopClass}`}>
            <MoodboardCell item={item} />
          </div>
        )
      })}
    </section>
  )
}
