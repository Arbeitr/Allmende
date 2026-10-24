'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { IconCheck, IconX, IconExternalLink, IconDownload } from '@tabler/icons-react'
import type { IconographyGuideline, Media } from '@/payload-types'

type IconExample = NonNullable<IconographyGuideline['examples']>[number]
type IconCategory = NonNullable<IconExample['category']>

const CATEGORY_ORDER: IconCategory[] = [
  'navigation',
  'action',
  'communication',
  'status',
  'social',
  'other',
  'local-group',
  'event',
  'campaign',
  'partner',
]

interface IconographyDisplayProps {
  guidelines: IconographyGuideline[]
}

export function IconographyDisplay({ guidelines }: IconographyDisplayProps) {
  const t = useTranslations('iconography')

  // Combine all guidelines into one view (usually there's only one per brand)
  const guideline = guidelines[0]

  if (!guideline) return null

  const specs = guideline.specifications
  const hasSpecs =
    specs?.strokeWidth ||
    specs?.cornerRadius ||
    specs?.gridSize ||
    specs?.padding ||
    specs?.opticalAlignment

  const hasSizingScale = guideline.sizingScale && guideline.sizingScale.length > 0

  const hasColorGuidelines = !!guideline.colorGuidelines

  const hasExamples = guideline.examples && guideline.examples.length > 0

  const hasUsageRules =
    guideline.affiliationSymbols?.guidelines || guideline.affiliationSymbols?.placementRules

  const hasDos = guideline.dos && guideline.dos.length > 0
  const hasDonts = guideline.donts && guideline.donts.length > 0

  const hasLibrary = guideline.iconLibrary?.name || guideline.iconLibrary?.url

  const styleLabels: Record<string, string> = {
    outline: 'Outline / Stroke',
    filled: 'Filled / Solid',
    duotone: 'Duotone',
    mixed: 'Mixed',
  }

  const categoryLabels: Record<IconCategory, string> = {
    navigation: t('categories.navigation'),
    action: t('categories.action'),
    communication: t('categories.communication'),
    status: t('categories.status'),
    social: t('categories.social'),
    other: t('categories.other'),
    'local-group': t('categories.localGroup'),
    event: t('categories.event'),
    campaign: t('categories.campaign'),
    partner: t('categories.partner'),
  }

  return (
    <div className="space-y-16">
      {/* Overview: style, description, specs, sizing scale, library */}
      <section className="rounded-lg border bg-card p-6 space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-semibold">{guideline.name}</h2>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
              {styleLabels[guideline.style] || guideline.style}
            </span>
          </div>
          {hasLibrary && (
            <div className="text-sm text-right">
              <div className="font-medium">{guideline.iconLibrary?.name}</div>
              {(guideline.iconLibrary?.version || guideline.iconLibrary?.license) && (
                <div className="text-muted-foreground">
                  {[
                    guideline.iconLibrary?.version && `v${guideline.iconLibrary.version}`,
                    guideline.iconLibrary?.license,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
              {guideline.iconLibrary?.url && (
                <a
                  href={guideline.iconLibrary.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  {t('viewLibrary')}
                  <IconExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          )}
        </div>

        {guideline.description && (
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.description} />
          </div>
        )}

        {(hasSpecs || hasSizingScale) && (
          <div className="space-y-6">
            <h3 className="text-lg font-medium">{t('specifications')}</h3>
            {hasSpecs && (
              <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
                {specs?.gridSize && (
                  <SpecCard label={t('gridSize')} value={`${specs.gridSize}px`} />
                )}
                {specs?.strokeWidth && (
                  <SpecCard label={t('strokeWidth')} value={`${specs.strokeWidth}px`} />
                )}
                {specs?.cornerRadius && (
                  <SpecCard label={t('cornerRadius')} value={`${specs.cornerRadius}px`} />
                )}
                {specs?.padding && <SpecCard label={t('padding')} value={`${specs.padding}px`} />}
              </div>
            )}
            {hasSizingScale && (
              <div>
                <div className="text-sm text-muted-foreground mb-3">{t('sizingScale')}</div>
                <div className="flex flex-wrap items-end gap-6">
                  {guideline.sizingScale?.map((size, idx) => (
                    <div key={idx} className="flex flex-col items-center gap-2">
                      <div
                        className="flex items-center justify-center rounded-lg border bg-muted"
                        style={{ width: size.size, height: size.size }}
                      >
                        <div
                          className="rounded bg-foreground/20"
                          style={{ width: size.size * 0.6, height: size.size * 0.6 }}
                        />
                      </div>
                      <div className="text-center">
                        <div className="font-mono text-sm">{size.size}px</div>
                        <div className="text-xs text-muted-foreground">{size.name}</div>
                        {size.strokeWidth && (
                          <div className="text-xs text-muted-foreground">
                            stroke: {size.strokeWidth}px
                          </div>
                        )}
                      </div>
                      {size.useCase && (
                        <div className="text-xs text-center text-muted-foreground max-w-20">
                          {size.useCase}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {specs?.opticalAlignment && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={specs.opticalAlignment} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* Color Guidelines */}
      {hasColorGuidelines && (
        <section>
          <h2 className="text-xl font-semibold mb-4">{t('colorGuidelines')}</h2>
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.colorGuidelines!} />
          </div>
        </section>
      )}

      {/* Icons & affiliation symbols in one gallery */}
      {(hasExamples || hasUsageRules) && (
        <section>
          <h2 className="text-xl font-semibold mb-6">{t('iconsAndSymbols')}</h2>
          {hasExamples && (
            <IconGallery examples={guideline.examples || []} categoryLabels={categoryLabels} />
          )}
          {guideline.affiliationSymbols?.guidelines && (
            <div className="mt-8">
              <h3 className="text-lg font-medium mb-3">{t('usageRules')}</h3>
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.affiliationSymbols.guidelines} />
              </div>
            </div>
          )}
          {guideline.affiliationSymbols?.placementRules && (
            <div className="mt-6">
              <h3 className="text-lg font-medium mb-3">{t('placementRules')}</h3>
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.affiliationSymbols.placementRules} />
              </div>
            </div>
          )}
        </section>
      )}

      {/* Dos and Don'ts */}
      {(hasDos || hasDonts) && (
        <section>
          <h2 className="text-xl font-semibold mb-6">
            {t('dos')} & {t('donts')}
          </h2>
          <div className="grid gap-8 lg:grid-cols-2">
            {hasDos && (
              <div>
                <h3 className="text-lg font-medium mb-4 flex items-center gap-2 text-green-600 dark:text-green-400">
                  <IconCheck className="h-5 w-5" />
                  {t('dos')}
                </h3>
                <ul className="space-y-3">
                  {guideline.dos?.map((item, idx) => {
                    const media = item.example as Media | undefined
                    return (
                      <li
                        key={idx}
                        className="rounded-lg border border-green-200 dark:border-green-800 p-4 bg-green-50 dark:bg-green-950/30"
                      >
                        <p className="font-medium">{item.rule}</p>
                        {media?.url && (
                          <div className="relative mt-3 aspect-video bg-white dark:bg-muted rounded overflow-hidden">
                            <Image
                              src={media.url}
                              alt={item.rule}
                              fill
                              className="object-contain p-2"
                            />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
            {hasDonts && (
              <div>
                <h3 className="text-lg font-medium mb-4 flex items-center gap-2 text-red-600 dark:text-red-400">
                  <IconX className="h-5 w-5" />
                  {t('donts')}
                </h3>
                <ul className="space-y-3">
                  {guideline.donts?.map((item, idx) => {
                    const media = item.example as Media | undefined
                    return (
                      <li
                        key={idx}
                        className="rounded-lg border border-red-200 dark:border-red-800 p-4 bg-red-50 dark:bg-red-950/30"
                      >
                        <p className="font-medium">{item.rule}</p>
                        {media?.url && (
                          <div className="relative mt-3 aspect-video bg-white dark:bg-muted rounded overflow-hidden">
                            <Image
                              src={media.url}
                              alt={item.rule}
                              fill
                              className="object-contain p-2"
                            />
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function SpecCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-background p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold">{value}</div>
    </div>
  )
}

function IconGallery({
  examples,
  categoryLabels,
}: {
  examples: IconExample[]
  categoryLabels: Record<IconCategory, string>
}) {
  const t = useTranslations('iconography')
  const [selected, setSelected] = useState<IconExample | null>(null)

  const categories = CATEGORY_ORDER.filter((category) =>
    examples.some((example) => (example.category || 'other') === category),
  )

  const grid = (items: IconExample[], showCategory: boolean) => (
    <IconGrid
      examples={items}
      categoryLabels={categoryLabels}
      showCategory={showCategory}
      onSelect={setSelected}
    />
  )

  const selectedMedia = selected?.file as Media | undefined

  return (
    <>
      {categories.length > 1 ? (
        <Tabs defaultValue="all">
          <TabsList className="flex-wrap h-auto">
            <TabsTrigger value="all">{t('all')}</TabsTrigger>
            {categories.map((category) => (
              <TabsTrigger key={category} value={category}>
                {categoryLabels[category]}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="all">{grid(examples, true)}</TabsContent>
          {categories.map((category) => (
            <TabsContent key={category} value={category}>
              {grid(
                examples.filter((example) => (example.category || 'other') === category),
                false,
              )}
            </TabsContent>
          ))}
        </Tabs>
      ) : (
        grid(examples, false)
      )}

      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent>
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  {categoryLabels[selected.category || 'other']}
                </DialogDescription>
              </DialogHeader>
              {selectedMedia?.url && (
                <div className="relative aspect-square w-full rounded-lg border bg-muted">
                  <Image
                    src={selectedMedia.url}
                    alt={selected.name}
                    fill
                    className="object-contain p-8"
                  />
                </div>
              )}
              {selected.usage && (
                <div>
                  <div className="text-sm font-medium">{t('usage')}</div>
                  <p className="mt-1 text-sm text-muted-foreground whitespace-pre-line">
                    {selected.usage}
                  </p>
                </div>
              )}
              {selectedMedia?.url && (
                <Button asChild>
                  <a href={selectedMedia.url} download={selectedMedia.filename || true}>
                    <IconDownload className="h-4 w-4" />
                    {t('download')}
                  </a>
                </Button>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

function IconGrid({
  examples,
  categoryLabels,
  showCategory,
  onSelect,
}: {
  examples: IconExample[]
  categoryLabels: Record<IconCategory, string>
  showCategory: boolean
  onSelect: (example: IconExample) => void
}) {
  return (
    <div className="grid gap-4 grid-cols-3 sm:grid-cols-4 lg:grid-cols-6">
      {examples.map((example, idx) => {
        const media = example.file as Media
        return (
          <button
            type="button"
            key={example.id || idx}
            onClick={() => onSelect(example)}
            className="flex flex-col items-center gap-2 rounded-lg border p-3 hover:bg-muted/50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            title={example.name}
          >
            {media?.url && (
              <div className="relative w-8 h-8">
                <Image src={media.url} alt={example.name} fill className="object-contain" />
              </div>
            )}
            <span className="text-xs text-center text-muted-foreground truncate w-full">
              {example.name}
            </span>
            {showCategory && (
              <Badge
                variant="secondary"
                className="max-w-full truncate px-1.5 py-0 text-[10px] font-normal"
              >
                {categoryLabels[example.category || 'other']}
              </Badge>
            )}
          </button>
        )
      })}
    </div>
  )
}
