import Image from 'next/image'
import { RichText } from '@/components/RichText'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import type { Brand, Media } from '@/payload-types'

interface BrandHeroProps {
  brand: Brand
}

export function BrandHero({ brand }: BrandHeroProps) {
  const primaryLogo = brand.logo?.primary as Media | null
  const secondaryLogo = brand.logo?.secondary as Media | null
  const logoIcon = brand.logo?.icon as Media | null
  const logomark = brand.logo?.logomark as Media | null
  const extraLogos = [
    { media: secondaryLogo, label: 'Secondary' },
    { media: logoIcon, label: 'Icon' },
    { media: logomark, label: 'Logomark' },
  ].filter((l) => l.media?.url)
  const hasAboutContent = brand.description || brand.mission

  return (
    <section id="overview" className="scroll-mt-20">
      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
        {/* Logo */}
        {primaryLogo?.url && (
          <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border bg-white p-4 md:h-32 md:w-32">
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
          <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{brand.name}</h1>
          {brand.tagline && <p className="mt-2 text-lg text-muted-foreground">{brand.tagline}</p>}

          {/* Mission Statement */}
          {brand.mission && (
            <div className="mt-4 prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={brand.mission} />
            </div>
          )}
        </div>
      </div>

      {/* About Accordion - Progressive Disclosure */}
      {hasAboutContent && (
        <Accordion type="single" collapsible className="mt-6">
          <AccordionItem value="about" className="border rounded-lg px-4">
            <AccordionTrigger className="text-base font-medium">
              About {brand.name}
            </AccordionTrigger>
            <AccordionContent>
              {brand.description && <p className="text-muted-foreground">{brand.description}</p>}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}

      {/* Extra Logos Row */}
      {extraLogos.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-4">
          {extraLogos.map(({ media, label }) => (
            <div key={label} className="flex flex-col items-center gap-1">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg border bg-white p-2">
                <Image
                  src={media!.url!}
                  alt={label}
                  width={40}
                  height={40}
                  className="h-full w-full object-contain"
                />
              </div>
              <span className="text-xs text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
