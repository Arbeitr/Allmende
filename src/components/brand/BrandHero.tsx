import Image from 'next/image'
import { RichText } from '@/components/RichText'
import type { Brand, Media } from '@/payload-types'

interface BrandHeroProps {
  brand: Brand
}

export function BrandHero({ brand }: BrandHeroProps) {
  const primaryLogo = brand.logo?.primary as Media | null

  return (
    <section id="overview" className="scroll-mt-20">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
        {/* Logo */}
        {primaryLogo?.url && (
          <div
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border bg-white p-4 md:h-32 md:w-32"
            style={{ borderColor: 'var(--brand-primary)' }}
          >
            <Image
              src={primaryLogo.url}
              alt={brand.name}
              width={96}
              height={96}
              className="h-full w-full object-contain"
            />
          </div>
        )}

        {/* Brand Info */}
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
            {brand.name}
          </h1>
          {/* Pantone-chip accent strip */}
          <div
            className="mt-3 h-[3px] w-10 rounded-full"
            style={{ backgroundColor: 'var(--brand-primary)' }}
          />
          {brand.tagline && (
            <p
              className="mt-3 text-lg"
              style={{ color: 'var(--brand-primary, var(--muted-foreground))' }}
            >
              {brand.tagline}
            </p>
          )}

          {/* Mission Statement */}
          {brand.mission && (
            <div className="mt-4 prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.mission} />
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
