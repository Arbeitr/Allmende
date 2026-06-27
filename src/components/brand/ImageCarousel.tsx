'use client'

import { useState } from 'react'
import Image from 'next/image'
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import type { Media } from '@/payload-types'

interface CarouselItem {
  image: number | Media
  title?: string | null
  caption?: string | null
  id?: string | null
}

interface ImageCarouselProps {
  items: CarouselItem[]
}

export function ImageCarousel({ items }: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0)

  if (!items || items.length === 0) return null

  const current = items[currentIndex]
  const imageData = typeof current.image === 'object' ? current.image : null

  const prev = () => setCurrentIndex((i) => (i === 0 ? items.length - 1 : i - 1))
  const next = () => setCurrentIndex((i) => (i === items.length - 1 ? 0 : i + 1))

  return (
    <div className="relative w-full overflow-hidden rounded-xl border bg-muted/30">
      {/* Image area */}
      <div className="relative flex h-96 items-center justify-center bg-muted/20">
        {imageData?.url ? (
          <Image
            src={imageData.url}
            alt={imageData.alt || current.title || ''}
            fill
            className="object-contain"
            sizes="(max-width: 768px) 100vw, 896px"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground text-sm">
            No image
          </div>
        )}

        {/* Prev / Next buttons */}
        {items.length > 1 && (
          <>
            <button
              onClick={prev}
              aria-label="Previous slide"
              className="absolute left-3 z-10 rounded-full bg-background/80 p-2 shadow-md backdrop-blur-sm transition-colors hover:bg-background"
            >
              <IconChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={next}
              aria-label="Next slide"
              className="absolute right-3 z-10 rounded-full bg-background/80 p-2 shadow-md backdrop-blur-sm transition-colors hover:bg-background"
            >
              <IconChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {/* Caption area */}
      {(current.title || current.caption) && (
        <div className="px-6 py-4 text-center">
          {current.title && <p className="font-semibold text-foreground">{current.title}</p>}
          {current.caption && (
            <p className="mt-1 text-sm text-muted-foreground">{current.caption}</p>
          )}
        </div>
      )}

      {/* Dot indicators */}
      {items.length > 1 && (
        <div className="flex justify-center gap-2 pb-4">
          {items.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              aria-label={`Go to slide ${i + 1}`}
              className={`h-2 w-2 rounded-full transition-colors ${
                i === currentIndex ? 'bg-foreground' : 'bg-muted-foreground/40'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  )
}
