'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { headingTag } from '@/components/ui/heading'
import type { LayoutSystem, Media } from '@/payload-types'

interface LayoutSystemDisplayProps {
  systems: LayoutSystem[]
  headingLevel?: number
}

export function LayoutSystemDisplay({ systems, headingLevel = 2 }: LayoutSystemDisplayProps) {
  if (systems.length === 0) return null

  // A brand can have several systems (e.g. a duplicated one); show all of them
  const nested = systems.length > 1
  const SetHeading = headingTag(headingLevel)

  return (
    <div className="space-y-16">
      {systems.map((system) => (
        <div
          key={system.id}
          className={nested ? 'border-t pt-12 first:border-t-0 first:pt-0' : undefined}
        >
          {nested && <SetHeading className="text-2xl font-semibold mb-8">{system.name}</SetHeading>}
          <LayoutSystemSet
            system={system}
            showName={!nested}
            headingLevel={nested ? headingLevel + 1 : headingLevel}
          />
        </div>
      ))}
    </div>
  )
}

function LayoutSystemSet({
  system,
  showName,
  headingLevel,
}: {
  system: LayoutSystem
  showName: boolean
  headingLevel: number
}) {
  const t = useTranslations('layouts')
  const H2 = headingTag(headingLevel)
  const H3 = headingTag(headingLevel + 1)

  // Group examples by context for tabs
  const examplesByContext = useMemo(() => {
    const examples = system.examples
    if (!examples) return {}
    return examples.reduce(
      (acc, example) => {
        const context = example.context || 'other'
        if (!acc[context]) acc[context] = []
        acc[context].push(example)
        return acc
      },
      {} as Record<string, typeof examples>,
    )
  }, [system.examples])

  const exampleContexts = Object.keys(examplesByContext)

  const hasGridSpecs =
    system.gridSpecifications?.columns ||
    system.gridSpecifications?.gutterSize ||
    system.gridSpecifications?.marginSize ||
    system.gridSpecifications?.maxWidth ||
    system.gridSpecifications?.gridImage

  const hasBreakpoints = system.breakpoints && system.breakpoints.length > 0

  const hasSpacingScale = system.spacingScale && system.spacingScale.length > 0

  const hasComposition =
    system.compositionRules || system.whiteSpaceGuidelines || system.alignmentRules

  const hasExamples = system.examples && system.examples.length > 0

  const contextLabels: Record<string, string> = {
    website: t('contexts.website'),
    mobile: t('contexts.mobile'),
    'print-a4': t('contexts.printA4'),
    'print-a5': t('contexts.printA5'),
    presentation: t('contexts.presentation'),
    social: t('contexts.social'),
    email: t('contexts.email'),
    other: t('contexts.other'),
  }

  return (
    <div className="space-y-16">
      {/* Description */}
      {system.description && (
        <section>
          {showName && <H2 className="text-xl font-semibold mb-4">{system.name}</H2>}
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={system.description} />
          </div>
        </section>
      )}

      {/* Grid Specifications */}
      {hasGridSpecs && (
        <section>
          <H2 className="text-xl font-semibold mb-6">{t('gridSpecs')}</H2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
            {system.gridSpecifications?.columns && (
              <SpecCard label={t('columns')} value={`${system.gridSpecifications.columns}`} />
            )}
            {system.gridSpecifications?.gutterSize && (
              <SpecCard label={t('gutter')} value={system.gridSpecifications.gutterSize} />
            )}
            {system.gridSpecifications?.marginSize && (
              <SpecCard label={t('margin')} value={system.gridSpecifications.marginSize} />
            )}
            {system.gridSpecifications?.maxWidth && (
              <SpecCard label={t('maxWidth')} value={system.gridSpecifications.maxWidth} />
            )}
          </div>
          {system.gridSpecifications?.gridImage && (
            <GridVisualization image={system.gridSpecifications.gridImage as Media} />
          )}
        </section>
      )}

      {/* Breakpoints */}
      {hasBreakpoints && (
        <section>
          <H2 className="text-xl font-semibold mb-6">{t('breakpoints')}</H2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-4 font-medium">Name</th>
                  <th className="text-left py-3 px-4 font-medium">Min Width</th>
                  <th className="text-left py-3 px-4 font-medium">Max Width</th>
                  <th className="text-left py-3 px-4 font-medium">{t('columns')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('gutter')}</th>
                  <th className="text-left py-3 px-4 font-medium">{t('margin')}</th>
                </tr>
              </thead>
              <tbody>
                {system.breakpoints?.map((bp, idx) => (
                  <tr key={idx} className="border-b">
                    <td className="py-3 px-4 font-medium">{bp.name}</td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.minWidth ? `${bp.minWidth}px` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm">
                      {bp.maxWidth ? `${bp.maxWidth}px` : '—'}
                    </td>
                    <td className="py-3 px-4 font-mono text-sm">{bp.columns || '—'}</td>
                    <td className="py-3 px-4 font-mono text-sm">{bp.gutterSize || '—'}</td>
                    <td className="py-3 px-4 font-mono text-sm">{bp.marginSize || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Visual breakpoint representation */}
          <div className="mt-6 space-y-2">
            {system.breakpoints?.map((bp, idx) => {
              const maxW = bp.maxWidth || 1920
              const minW = bp.minWidth || 0
              const widthPercent = Math.min((maxW / 1920) * 100, 100)
              return (
                <div key={idx} className="flex items-center gap-3">
                  <span className="w-24 text-sm text-muted-foreground">{bp.name}</span>
                  <div className="flex-1 h-3 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-primary/30 rounded-full"
                      style={{ width: `${widthPercent}%`, marginLeft: `${(minW / 1920) * 100}%` }}
                    />
                  </div>
                  <span className="w-32 text-xs text-muted-foreground text-right">
                    {minW}px – {bp.maxWidth ? `${bp.maxWidth}px` : '∞'}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Spacing Scale */}
      {hasSpacingScale && (
        <section>
          <H2 className="text-xl font-semibold mb-6">{t('spacingScale')}</H2>
          <div className="space-y-3">
            {system.spacingScale?.map((space, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <span className="w-12 font-mono text-sm">{space.name}</span>
                <div
                  className="h-6 bg-primary/20 border border-primary/40 rounded"
                  style={{ width: space.value }}
                />
                <span className="font-mono text-sm text-muted-foreground">{space.value}</span>
                {space.useCase && (
                  <span className="text-sm text-muted-foreground">— {space.useCase}</span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Composition Rules */}
      {hasComposition && (
        <section>
          <H2 className="text-xl font-semibold mb-6">{t('composition')}</H2>
          <div className="space-y-8">
            {system.compositionRules && (
              <div>
                <H3 className="text-lg font-medium mb-3">{t('compositionRules')}</H3>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={system.compositionRules} />
                </div>
              </div>
            )}
            {system.whiteSpaceGuidelines && (
              <div>
                <H3 className="text-lg font-medium mb-3">{t('whiteSpace')}</H3>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={system.whiteSpaceGuidelines} />
                </div>
              </div>
            )}
            {system.alignmentRules && (
              <div>
                <H3 className="text-lg font-medium mb-3">{t('alignment')}</H3>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={system.alignmentRules} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Examples with Tabs by Context */}
      {hasExamples && (
        <section>
          <H2 className="text-xl font-semibold mb-6">{t('examples')}</H2>
          {exampleContexts.length > 1 ? (
            <ExampleTabs
              contexts={exampleContexts}
              examplesByContext={examplesByContext}
              contextLabels={contextLabels}
              headingLevel={headingLevel + 1}
            />
          ) : (
            <ExampleGrid examples={system.examples || []} headingLevel={headingLevel + 1} />
          )}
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

function GridVisualization({ image }: { image: Media }) {
  if (!image?.url) return null

  return (
    <div className="rounded-lg border overflow-hidden">
      <div className="relative aspect-video bg-muted">
        <Image src={image.url} alt="Grid visualization" fill className="object-contain" />
      </div>
    </div>
  )
}

function ExampleTabs({
  contexts,
  examplesByContext,
  contextLabels,
  headingLevel,
}: {
  contexts: string[]
  examplesByContext: Record<string, LayoutSystem['examples']>
  contextLabels: Record<string, string>
  headingLevel: number
}) {
  const [activeTab, setActiveTab] = useState(contexts[0])

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab}>
      <TabsList>
        {contexts.map((context) => (
          <TabsTrigger key={context} value={context}>
            {contextLabels[context] || context}
          </TabsTrigger>
        ))}
      </TabsList>
      {contexts.map((context) => (
        <TabsContent key={context} value={context}>
          <ExampleGrid examples={examplesByContext[context] || []} headingLevel={headingLevel} />
        </TabsContent>
      ))}
    </Tabs>
  )
}

function ExampleGrid({
  examples,
  headingLevel,
}: {
  examples: NonNullable<LayoutSystem['examples']>
  headingLevel: number
}) {
  const ExampleHeading = headingTag(headingLevel)
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      {examples.map((example, idx) => {
        const media = example.image as Media
        return (
          <figure key={idx} className="rounded-lg border overflow-hidden">
            {media?.url && (
              <div className="relative aspect-video bg-muted">
                <Image src={media.url} alt={example.name} fill className="object-contain p-2" />
              </div>
            )}
            <figcaption className="p-4">
              <ExampleHeading className="font-medium">{example.name}</ExampleHeading>
              {example.description && (
                <p className="mt-1 text-sm text-muted-foreground">{example.description}</p>
              )}
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
