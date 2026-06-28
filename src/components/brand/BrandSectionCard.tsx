'use client'

import Image from 'next/image'
import { useState, type ReactNode } from 'react'
import { IconChevronRight } from '@tabler/icons-react'
import { BrandLink } from '@/components/brand/BrandLink'
import { cn } from '@/lib/utils'

interface BrandSectionCardProps {
  href: string
  title: string
  description?: string
  /** Custom thumbnail content (e.g., ColorSwatchThumbnail) */
  thumbnail?: ReactNode
  /** Image from Media collection with sizes */
  image?: {
    url?: string | null
    sizes?: {
      card?: { url?: string | null }
      thumbnail?: { url?: string | null }
    }
    alt?: string
  } | null
  /** Fallback icon when no thumbnail or image */
  icon?: ReactNode
  /** Badge showing count (e.g., "12 colors") */
  badge?: string
  /** Additional class names */
  className?: string
}

const ACCENT = 'var(--brand-primary, var(--primary))'

export function BrandSectionCard({
  href,
  title,
  description,
  thumbnail,
  image,
  icon,
  badge,
  className,
}: BrandSectionCardProps) {
  const [isHovered, setIsHovered] = useState(false)

  // Determine image URL (prefer card size, then thumbnail, then original)
  const imageUrl = image?.sizes?.card?.url || image?.sizes?.thumbnail?.url || image?.url

  return (
    <BrandLink
      href={href}
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-lg border bg-card transition-all hover:shadow-md',
        className,
      )}
      style={isHovered ? { borderColor: ACCENT } : undefined}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Top accent bar — slides in from left on hover */}
      <div
        className="h-0.5 w-full origin-left scale-x-0 transition-transform duration-300 group-hover:scale-x-100"
        style={{ backgroundColor: ACCENT }}
      />

      {/* Thumbnail area */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
        {thumbnail ? (
          <div className="h-full w-full">{thumbnail}</div>
        ) : imageUrl ? (
          <Image
            src={imageUrl}
            alt={image?.alt || title}
            fill
            className="object-cover transition-transform group-hover:scale-105"
          />
        ) : icon ? (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <div className="h-12 w-12 opacity-50">{icon}</div>
          </div>
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-muted">
            <span className="text-sm text-muted-foreground">No preview</span>
          </div>
        )}

        {/* Badge */}
        {badge && (
          <span
            className="absolute right-2 top-2 rounded-full bg-background/90 px-2 py-0.5 text-xs font-medium backdrop-blur-sm"
            style={isHovered ? { color: ACCENT } : undefined}
          >
            {badge}
          </span>
        )}
      </div>

      {/* Content area */}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center justify-between">
          <h3
            className="font-semibold text-foreground transition-colors"
            style={isHovered ? { color: ACCENT } : undefined}
          >
            {title}
          </h3>
          <IconChevronRight
            className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            style={isHovered ? { color: ACCENT } : undefined}
          />
        </div>
        {description && (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{description}</p>
        )}
      </div>
    </BrandLink>
  )
}
