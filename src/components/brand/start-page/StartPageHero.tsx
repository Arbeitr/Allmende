import Image from 'next/image'
import Link from 'next/link'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { startPageIconMap } from './icon-map'
import { getContrastColor } from './color-utils'
import type { Brand, Media } from '@/payload-types'

interface StartPageHeroProps {
  brand: Brand
  brandColor?: string
}

export async function StartPageHero({ brand, brandColor }: StartPageHeroProps) {
  const t = await getTranslations('startPage')
  const hero = brand.startPageHero
  if (!hero?.enabled) return null

  const title = hero.title || brand.name
  const subtitle = hero.subtitle || brand.tagline || ''
  const primaryLogo = brand.logo?.primary as Media | undefined

  const bgStyle: React.CSSProperties = {}
  if (hero.backgroundType === 'color' && hero.backgroundColor) {
    bgStyle.backgroundColor = hero.backgroundColor
  }

  const bgImage =
    hero.backgroundType === 'image' ? (hero.backgroundImage as Media | undefined) : null

  return (
    <section
      className="relative container flex flex-col items-center justify-center gap-6 pb-8 pt-16 text-center md:pt-24"
      style={bgStyle}
    >
      {bgImage?.url && (
        <div className="absolute inset-0 -z-10 overflow-hidden">
          <Image src={bgImage.url} alt="" fill className="object-cover opacity-20" priority />
        </div>
      )}

      {primaryLogo?.url && (
        <Image
          src={primaryLogo.url}
          alt={brand.name}
          width={120}
          height={120}
          className="mb-2 h-20 w-auto object-contain md:h-28"
        />
      )}

      <h1 className="text-3xl font-bold leading-tight tracking-tighter md:text-5xl lg:text-6xl">
        {title}
      </h1>

      {subtitle && (
        <p className="max-w-[600px] text-lg text-muted-foreground md:text-xl">{subtitle}</p>
      )}

      {hero.ctaButtons && hero.ctaButtons.length > 0 && (
        <div className="flex flex-col gap-4 sm:flex-row">
          {hero.ctaButtons.map((btn, i) => {
            const IconComponent = btn.icon ? startPageIconMap[btn.icon] : null
            return (
              <Button
                key={i}
                variant={btn.variant === 'outline' ? 'outline' : 'default'}
                size="lg"
                asChild
                style={
                  brandColor
                    ? btn.variant === 'outline'
                      ? { color: brandColor, borderColor: brandColor }
                      : { backgroundColor: brandColor, color: getContrastColor(brandColor) }
                    : undefined
                }
              >
                <Link href={btn.url}>
                  {IconComponent && <IconComponent className="mr-2 h-5 w-5" />}
                  {btn.label}
                </Link>
              </Button>
            )
          })}
        </div>
      )}

      {(!hero.ctaButtons || hero.ctaButtons.length === 0) && (
        <p className="text-sm text-muted-foreground">{t('heroNoCta')}</p>
      )}
    </section>
  )
}
