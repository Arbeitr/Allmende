'use client'

import { useState, useEffect, useRef } from 'react'
import Image from 'next/image'
import { IconChevronLeft, IconChevronRight, IconArrowsMaximize, IconX } from '@tabler/icons-react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { Media } from '@/payload-types'
import {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogClose,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'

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
  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxIndex, setLightboxIndex] = useState(0)
  const touchStartX = useRef<number | null>(null)

  useEffect(() => {
    if (!lightboxOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') setLightboxIndex((i) => (i === 0 ? items.length - 1 : i - 1))
      if (e.key === 'ArrowRight') setLightboxIndex((i) => (i === items.length - 1 ? 0 : i + 1))
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [lightboxOpen, items.length])

  if (!items || items.length === 0) return null

  const current = items[currentIndex]
  const imageData = typeof current.image === 'object' ? current.image : null

  const prev = () => setCurrentIndex((i) => (i === 0 ? items.length - 1 : i - 1))
  const next = () => setCurrentIndex((i) => (i === items.length - 1 ? 0 : i + 1))

  const lightboxPrev = () => setLightboxIndex((i) => (i === 0 ? items.length - 1 : i - 1))
  const lightboxNext = () => setLightboxIndex((i) => (i === items.length - 1 ? 0 : i + 1))

  const openLightbox = () => {
    setLightboxIndex(currentIndex)
    setLightboxOpen(true)
  }

  const lightboxItem = items[lightboxIndex]
  const lightboxImageData = typeof lightboxItem?.image === 'object' ? lightboxItem.image : null
  const lightboxUrl = lightboxImageData?.url

  return (
    <>
      <div className="relative w-full overflow-hidden rounded-xl border bg-muted/30">
        {/* Image area */}
        <div
          className="relative flex h-96 cursor-pointer items-center justify-center bg-muted/20"
          onClick={openLightbox}
          role="button"
          tabIndex={0}
          aria-label="Open image in lightbox"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') openLightbox()
          }}
        >
          {imageData?.url ? (
            <Image
              src={imageData.url}
              alt={imageData.alt || current.title || ''}
              fill
              className="object-contain"
              sizes="(max-width: 768px) 100vw, 896px"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-muted-foreground">
              No image
            </div>
          )}

          {/* Expand hint — always visible */}
          {imageData?.url && (
            <div className="absolute right-3 top-3 z-10 rounded-full bg-background/80 p-1.5 shadow-md backdrop-blur-sm">
              <IconArrowsMaximize className="h-4 w-4" />
            </div>
          )}

          {/* Prev / Next buttons */}
          {items.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  prev()
                }}
                aria-label="Previous slide"
                className="absolute left-3 z-10 rounded-full bg-background/80 p-2 shadow-md backdrop-blur-sm transition-colors hover:bg-background"
              >
                <IconChevronLeft className="h-5 w-5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  next()
                }}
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

      {/* Lightbox */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogPortal>
          <DialogOverlay />
          <DialogPrimitive.Content className="fixed inset-0 z-[60] flex flex-col bg-black outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[90vh] sm:w-[90vw] sm:max-h-[90vh] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg">
            <DialogTitle className="sr-only">
              {lightboxImageData?.alt || lightboxItem?.title || 'Image'}
            </DialogTitle>
            <DialogDescription className="sr-only">
              {lightboxItem?.caption || lightboxItem?.title || 'Image viewer'}
            </DialogDescription>

            {/* Image area with swipe support */}
            <div
              className="relative min-h-0 flex-1 p-4"
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0].clientX
              }}
              onTouchEnd={(e) => {
                if (touchStartX.current === null) return
                const delta = touchStartX.current - e.changedTouches[0].clientX
                if (delta > 50) lightboxNext()
                else if (delta < -50) lightboxPrev()
                touchStartX.current = null
              }}
            >
              {lightboxUrl && (
                <div className="relative h-full w-full">
                  <Image
                    src={lightboxUrl}
                    alt={lightboxImageData?.alt || lightboxItem?.title || ''}
                    fill
                    className="object-contain"
                    sizes="90vw"
                  />
                </div>
              )}

            </div>

            {/* Footer */}
            {(items.length > 1 || lightboxItem?.title || lightboxItem?.caption) && (
              <div className="px-6 py-4 text-center">
                {items.length > 1 && (
                  <p className="mb-1 text-xs text-white/50">
                    {lightboxIndex + 1} / {items.length}
                  </p>
                )}
                {lightboxItem?.title && (
                  <p className="font-semibold text-white">{lightboxItem.title}</p>
                )}
                {lightboxItem?.caption && (
                  <p className="mt-1 text-sm text-white/70">{lightboxItem.caption}</p>
                )}
              </div>
            )}

            {/* Close button */}
            <DialogClose className="absolute right-4 top-4 z-10 rounded-full bg-white/10 p-1.5 text-white backdrop-blur-sm transition-colors hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/20">
              <IconX className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DialogClose>

            {/* Prev / Next — anchored to dialog, not image area, to avoid jumping */}
            {items.length > 1 && (
              <>
                <button
                  onClick={lightboxPrev}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <IconChevronLeft className="h-6 w-6" />
                </button>
                <button
                  onClick={lightboxNext}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white backdrop-blur-sm transition-colors hover:bg-white/20"
                >
                  <IconChevronRight className="h-6 w-6" />
                </button>
              </>
            )}
          </DialogPrimitive.Content>
        </DialogPortal>
      </Dialog>
    </>
  )
}
