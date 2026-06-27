'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { IconCheck, IconX, IconExternalLink } from '@tabler/icons-react'
import type { IconographyGuideline, Media } from '@/payload-types'

interface IconographyDisplayProps {
  guidelines: IconographyGuideline[]
}

export function IconographyDisplay({ guidelines }: IconographyDisplayProps) {
  const t = useTranslations('iconography')

  // Combine all guidelines into one view (usually there's only one per brand)
  const guideline = guidelines[0]

  // Group examples by category for tabs
  const examplesByCategory = useMemo(() => {
    if (!guideline?.examples) return {}
    return guideline.examples.reduce(
      (acc, example) => {
        const category = example.category || 'other'
        if (!acc[category]) acc[category] = []
        acc[category].push(example)
        return acc
      },
      {} as Record<string, typeof guideline.examples>,
    )
  }, [guideline?.examples])

  const exampleCategories = Object.keys(examplesByCategory)

  // Group affiliation symbols by purpose for tabs
  const symbolsByPurpose = useMemo(() => {
    if (!guideline?.affiliationSymbols?.symbols) return {}
    return guideline.affiliationSymbols.symbols.reduce(
      (acc, symbol) => {
        const purpose = symbol.purpose || 'other'
        if (!acc[purpose]) acc[purpose] = []
        acc[purpose].push(symbol)
        return acc
      },
      {} as Record<string, typeof guideline.affiliationSymbols.symbols>,
    )
  }, [guideline?.affiliationSymbols?.symbols])

  if (!guideline) return null

  const hasSpecs =
    guideline.specifications?.strokeWidth ||
    guideline.specifications?.cornerRadius ||
    guideline.specifications?.gridSize ||
    guideline.specifications?.padding ||
    guideline.specifications?.opticalAlignment

  const hasSizingScale = guideline.sizingScale && guideline.sizingScale.length > 0

  const hasColorGuidelines = !!guideline.colorGuidelines

  const hasExamples = guideline.examples && guideline.examples.length > 0

  const hasAffiliationSymbols =
    guideline.affiliationSymbols?.guidelines ||
    (guideline.affiliationSymbols?.symbols && guideline.affiliationSymbols.symbols.length > 0) ||
    guideline.affiliationSymbols?.placementRules

  const hasDos = guideline.dos && guideline.dos.length > 0
  const hasDonts = guideline.donts && guideline.donts.length > 0

  const hasLibrary = guideline.iconLibrary?.name || guideline.iconLibrary?.url

  const symbolPurposes = Object.keys(symbolsByPurpose)

  const styleLabels: Record<string, string> = {
    outline: 'Outline / Stroke',
    filled: 'Filled / Solid',
    duotone: 'Duotone',
    mixed: 'Mixed',
  }

  const categoryLabels: Record<string, string> = {
    navigation: t('categories.navigation'),
    action: t('categories.action'),
    communication: t('categories.communication'),
    status: t('categories.status'),
    social: t('categories.social'),
    other: t('categories.other'),
  }

  const purposeLabels: Record<string, string> = {
    'local-group': t('purposes.localGroup'),
    event: t('purposes.event'),
    campaign: t('purposes.campaign'),
    partner: t('purposes.partner'),
  }

  return (
    <div className="space-y-16">
      {/* Style & Description */}
      <section>
        <div className="flex items-center gap-3 mb-4">
          <h2 className="text-xl font-semibold">{guideline.name}</h2>
          <span className="rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary">
            {styleLabels[guideline.style] || guideline.style}
          </span>
        </div>
        {guideline.description && (
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.description} />
          </div>
        )}
      </section>

      {/* Technical Specifications */}
      {hasSpecs && (
        <section>
          <h2 className="text-xl font-semibold mb-6">{t('specifications')}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {guideline.specifications?.gridSize && (
              <SpecCard label={t('gridSize')} value={`${guideline.specifications.gridSize}px`} />
            )}
            {guideline.specifications?.strokeWidth && (
              <SpecCard
                label={t('strokeWidth')}
                value={`${guideline.specifications.strokeWidth}px`}
              />
            )}
            {guideline.specifications?.cornerRadius && (
              <SpecCard
                label={t('cornerRadius')}
                value={`${guideline.specifications.cornerRadius}px`}
              />
            )}
            {guideline.specifications?.padding && (
              <SpecCard label={t('padding')} value={`${guideline.specifications.padding}px`} />
            )}
          </div>
          {guideline.specifications?.opticalAlignment && (
            <div className="mt-6 prose prose-neutral dark:prose-invert max-w-none">
              <RichText content={guideline.specifications.opticalAlignment} />
            </div>
          )}
        </section>
      )}

      {/* Sizing Scale */}
      {hasSizingScale && (
        <section>
          <h2 className="text-xl font-semibold mb-6">{t('sizingScale')}</h2>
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
        </section>
      )}

      {/* Color Guidelines */}
      {hasColorGuidelines && (
        <section>
          <h2 className="text-xl font-semibold mb-4">{t('colorGuidelines')}</h2>
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.colorGuidelines!} />
          </div>
        </section>
      )}

      {/* Example Icons with Tabs by Category */}
      {hasExamples && (
        <section>
          <h2 className="text-xl font-semibold mb-6">{t('examples')}</h2>
          {exampleCategories.length > 1 ? (
            <IconExampleTabs
              categories={exampleCategories}
              examplesByCategory={examplesByCategory}
              categoryLabels={categoryLabels}
            />
          ) : (
            <IconGrid examples={guideline.examples || []} />
          )}
        </section>
      )}

      {/* Affiliation Symbols with Tabs by Purpose */}
      {hasAffiliationSymbols && (
        <section>
          <h2 className="text-xl font-semibold mb-6">{t('affiliationSymbols')}</h2>
          {guideline.affiliationSymbols?.guidelines && (
            <div className="prose prose-neutral dark:prose-invert max-w-none mb-6">
              <RichText content={guideline.affiliationSymbols.guidelines} />
            </div>
          )}
          {symbolPurposes.length > 1 ? (
            <AffiliationSymbolTabs
              purposes={symbolPurposes}
              symbolsByPurpose={symbolsByPurpose}
              purposeLabels={purposeLabels}
            />
          ) : symbolPurposes.length === 1 ? (
            <SymbolGrid symbols={symbolsByPurpose[symbolPurposes[0]] || []} />
          ) : null}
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

      {/* Icon Library Info */}
      {hasLibrary && (
        <section>
          <h2 className="text-xl font-semibold mb-4">{t('library')}</h2>
          <div className="rounded-lg border bg-card p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-medium">{guideline.iconLibrary?.name}</h3>
                {guideline.iconLibrary?.version && (
                  <p className="text-sm text-muted-foreground">
                    Version {guideline.iconLibrary.version}
                  </p>
                )}
                {guideline.iconLibrary?.license && (
                  <p className="text-sm text-muted-foreground">
                    License: {guideline.iconLibrary.license}
                  </p>
                )}
              </div>
              {guideline.iconLibrary?.url && (
                <a
                  href={guideline.iconLibrary.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-primary hover:underline"
                >
                  {t('viewLibrary')}
                  <IconExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

function SpecCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="text-sm text-muted-foreground">{label}</div>
      <div className="mt-1 font-mono text-2xl font-semibold">{value}</div>
    </div>
  )
}

function IconExampleTabs({
  categories,
  examplesByCategory,
  categoryLabels,
}: {
  categories: string[]
  examplesByCategory: Record<string, IconographyGuideline['examples']>
  categoryLabels: Record<string, string>
}) {
  const [activeTab, setActiveTab] = useState(categories[0])

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList>
        {categories.map((category) => (
          <TabsTrigger key={category} value={category}>
            {categoryLabels[category] || category}
          </TabsTrigger>
        ))}
      </TabsList>
      {categories.map((category) => (
        <TabsContent key={category} value={category}>
          <IconGrid examples={examplesByCategory[category] || []} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function IconGrid({ examples }: { examples: NonNullable<IconographyGuideline['examples']> }) {
  return (
    <div className="grid gap-4 grid-cols-4 sm:grid-cols-6 lg:grid-cols-8">
      {examples.map((example, idx) => {
        const media = example.file as Media
        return (
          <div
            key={idx}
            className="flex flex-col items-center gap-2 rounded-lg border p-3 hover:bg-muted/50 transition-colors"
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
          </div>
        )
      })}
    </div>
  )
}

function AffiliationSymbolTabs({
  purposes,
  symbolsByPurpose,
  purposeLabels,
}: {
  purposes: string[]
  symbolsByPurpose: Record<
    string,
    NonNullable<IconographyGuideline['affiliationSymbols']>['symbols']
  >
  purposeLabels: Record<string, string>
}) {
  const [activeTab, setActiveTab] = useState(purposes[0])

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList>
        {purposes.map((purpose) => (
          <TabsTrigger key={purpose} value={purpose}>
            {purposeLabels[purpose] || purpose}
          </TabsTrigger>
        ))}
      </TabsList>
      {purposes.map((purpose) => (
        <TabsContent key={purpose} value={purpose}>
          <SymbolGrid symbols={symbolsByPurpose[purpose] || []} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function SymbolGrid({
  symbols,
}: {
  symbols: NonNullable<NonNullable<IconographyGuideline['affiliationSymbols']>['symbols']>
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {symbols.map((symbol, idx) => {
        const media = symbol.symbol as Media
        return (
          <div key={idx} className="rounded-lg border overflow-hidden">
            {media?.url && (
              <div className="relative aspect-square bg-muted p-4">
                <Image src={media.url} alt={symbol.name} fill className="object-contain p-4" />
              </div>
            )}
            <div className="p-4">
              <h4 className="font-medium">{symbol.name}</h4>
              {symbol.usage && <p className="mt-1 text-sm text-muted-foreground">{symbol.usage}</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
