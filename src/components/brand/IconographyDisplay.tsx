'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Heading } from '@/components/ui/heading'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { IconCheck, IconX, IconExternalLink, IconDownload } from '@tabler/icons-react'
import { extractPlainText } from '@/lib/utils/extract-plain-text'
import type { IconographyGuideline, Media } from '@/payload-types'

// An untouched Lexical editor still serializes to an empty root, so truthiness isn't enough
const hasRichText = (content: unknown) => extractPlainText(content).length > 0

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
  headingLevel?: number
}

export function IconographyDisplay({ guidelines, headingLevel = 2 }: IconographyDisplayProps) {
  if (guidelines.length === 0) return null

  // A brand can have several sets (e.g. a duplicated guideline); show all of them
  const nested = guidelines.length > 1

  return (
    <div className="space-y-16">
      {guidelines.map((guideline) => (
        <div
          key={guideline.id}
          className={nested ? 'border-t pt-12 first:border-t-0 first:pt-0' : undefined}
        >
          <IconographySet guideline={guideline} nested={nested} headingLevel={headingLevel} />
        </div>
      ))}
    </div>
  )
}

function IconographySet({
  guideline,
  nested,
  headingLevel,
}: {
  guideline: IconographyGuideline
  nested: boolean
  headingLevel: number
}) {
  const t = useTranslations('iconography')

  // With several sets the set name is the top heading, so inner headings drop one level
  const sectionLevel = nested ? headingLevel + 1 : headingLevel
  const subLevel = sectionLevel + 1
  const sectionClass = nested ? 'text-lg font-semibold' : 'text-xl font-semibold'

  const specs = guideline.specifications
  const hasOptical = hasRichText(specs?.opticalAlignment)
  const hasSpecs =
    specs?.strokeWidth || specs?.cornerRadius || specs?.gridSize || specs?.padding || hasOptical

  const hasSizingScale = guideline.sizingScale && guideline.sizingScale.length > 0

  const hasColorGuidelines = hasRichText(guideline.colorGuidelines)
  const hasUsageGuidelines = hasRichText(guideline.affiliationSymbols?.guidelines)
  const hasPlacementRules = hasRichText(guideline.affiliationSymbols?.placementRules)

  const hasGuidelines =
    hasSpecs || hasSizingScale || hasColorGuidelines || hasUsageGuidelines || hasPlacementRules

  const hasExamples = guideline.examples && guideline.examples.length > 0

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
    <div className="space-y-12">
      {/* Intro: set name, style and description */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <Heading
            level={headingLevel}
            className={nested ? 'text-2xl font-semibold' : 'text-xl font-semibold'}
          >
            {guideline.name}
          </Heading>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            {styleLabels[guideline.style] || guideline.style}
          </span>
        </div>
        {guideline.description && (
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.description} />
          </div>
        )}
      </header>

      {/* Icons & affiliation symbols in one gallery */}
      {hasExamples && (
        <section>
          <Heading level={sectionLevel} className={`${sectionClass} mb-4`}>
            {t('iconsAndSymbols')}
          </Heading>
          <IconGallery examples={guideline.examples || []} categoryLabels={categoryLabels} />
        </section>
      )}

      {/* Guidelines: specs, sizes, color, usage, placement */}
      {hasGuidelines && (
        <section>
          <Heading level={sectionLevel} className={`${sectionClass} mb-6`}>
            {t('guidelines')}
          </Heading>
          <div className="space-y-8">
            {(hasSpecs || hasSizingScale) && (
              <div className="space-y-4">
                <Heading level={subLevel} className="text-base font-medium">
                  {t('specifications')}
                </Heading>
                {hasSpecs && (
                  <div className="grid gap-3 grid-cols-2 sm:grid-cols-4">
                    {specs?.gridSize && (
                      <SpecCard label={t('gridSize')} value={`${specs.gridSize}px`} />
                    )}
                    {specs?.strokeWidth && (
                      <SpecCard label={t('strokeWidth')} value={`${specs.strokeWidth}px`} />
                    )}
                    {specs?.cornerRadius && (
                      <SpecCard label={t('cornerRadius')} value={`${specs.cornerRadius}px`} />
                    )}
                    {specs?.padding && (
                      <SpecCard label={t('padding')} value={`${specs.padding}px`} />
                    )}
                  </div>
                )}
                {hasOptical && (
                  <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                    <RichText content={specs!.opticalAlignment!} />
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
              </div>
            )}
            {hasColorGuidelines && (
              <ProseBlock
                headingLevel={subLevel}
                title={t('colorGuidelines')}
                content={guideline.colorGuidelines!}
              />
            )}
            {hasUsageGuidelines && (
              <ProseBlock
                headingLevel={subLevel}
                title={t('usageRules')}
                content={guideline.affiliationSymbols!.guidelines!}
              />
            )}
            {hasPlacementRules && (
              <ProseBlock
                headingLevel={subLevel}
                title={t('placementRules')}
                content={guideline.affiliationSymbols!.placementRules!}
              />
            )}
          </div>
        </section>
      )}

      {/* Dos and Don'ts */}
      {(hasDos || hasDonts) && (
        <section>
          <Heading level={sectionLevel} className={`${sectionClass} mb-6`}>
            {t('dos')} & {t('donts')}
          </Heading>
          <div className="grid gap-8 lg:grid-cols-2">
            {hasDos && (
              <RuleList
                headingLevel={subLevel}
                variant="do"
                label={t('dos')}
                items={guideline.dos || []}
              />
            )}
            {hasDonts && (
              <RuleList
                headingLevel={subLevel}
                variant="dont"
                label={t('donts')}
                items={guideline.donts || []}
              />
            )}
          </div>
        </section>
      )}

      {/* Icon library source, kept apart from the brand's own guidelines */}
      {hasLibrary && (
        <section>
          <Heading level={sectionLevel} className={`${sectionClass} mb-4`}>
            {t('library')}
          </Heading>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border bg-card px-5 py-4">
            <div>
              <div className="font-medium">{guideline.iconLibrary?.name}</div>
              {(guideline.iconLibrary?.version || guideline.iconLibrary?.license) && (
                <div className="text-sm text-muted-foreground">
                  {[
                    guideline.iconLibrary?.version && `v${guideline.iconLibrary.version}`,
                    guideline.iconLibrary?.license,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
            </div>
            {guideline.iconLibrary?.url && (
              <a
                href={guideline.iconLibrary.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
              >
                {t('viewLibrary')}
                <IconExternalLink className="h-4 w-4" />
              </a>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

function ProseBlock({
  headingLevel,
  title,
  content,
}: {
  headingLevel: number
  title: string
  content: unknown
}) {
  return (
    <div>
      <Heading level={headingLevel} className="text-base font-medium mb-3">
        {title}
      </Heading>
      <div className="prose prose-neutral dark:prose-invert max-w-none">
        <RichText content={content as Parameters<typeof RichText>[0]['content']} />
      </div>
    </div>
  )
}

function RuleList({
  headingLevel,
  variant,
  label,
  items,
}: {
  headingLevel: number
  variant: 'do' | 'dont'
  label: string
  items: NonNullable<IconographyGuideline['dos']>
}) {
  const isDo = variant === 'do'
  const Icon = isDo ? IconCheck : IconX

  return (
    <div>
      <Heading
        level={headingLevel}
        className={`mb-3 flex items-center gap-1.5 text-sm font-medium ${
          isDo ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
        }`}
      >
        <Icon className="h-4 w-4" />
        {label}
      </Heading>
      <ul className="space-y-2">
        {items.map((item, idx) => {
          const media = item.example as Media | null | undefined
          return (
            <li
              key={item.id || idx}
              className={`flex items-center gap-3 rounded-md border p-2 ${
                isDo
                  ? 'border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30'
                  : 'border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30'
              }`}
            >
              {media?.url && (
                <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded bg-white dark:bg-muted">
                  <Image src={media.url} alt={item.rule} fill className="object-contain p-1.5" />
                </div>
              )}
              <p className="text-sm">{item.rule}</p>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SpecCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border bg-card px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="font-mono text-base font-semibold">{value}</div>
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
