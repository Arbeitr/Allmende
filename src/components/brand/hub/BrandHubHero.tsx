import { RichText } from '@/components/RichText'
import type { Brand } from '@/payload-types'

interface BrandHubHeroProps {
  brand: Brand
  eyebrow: string
}

export function BrandHubHero({ brand, eyebrow }: BrandHubHeroProps) {
  // Fallback order: hub intro → description → mission
  const richIntro = brand.hubHero?.intro ?? (brand.description ? null : brand.mission)

  return (
    <section id="overview" className="grid scroll-mt-20 gap-10 md:grid-cols-2 md:gap-16">
      <div className="flex flex-col justify-center">
        <p className="text-lg text-muted-foreground">{eyebrow}</p>
        <h1 className="font-display mt-2 text-[clamp(2.75rem,7vw,5.5rem)] leading-[1.02] font-medium tracking-tight text-balance">
          {brand.name}
        </h1>
      </div>

      <div className="flex flex-col justify-center gap-4">
        {brand.tagline && <p className="text-2xl leading-snug">{brand.tagline}</p>}
        {richIntro ? (
          <div className="prose prose-neutral dark:prose-invert max-w-none text-muted-foreground">
            <RichText content={richIntro} />
          </div>
        ) : (
          brand.description && <p className="text-muted-foreground">{brand.description}</p>
        )}
      </div>
    </section>
  )
}
