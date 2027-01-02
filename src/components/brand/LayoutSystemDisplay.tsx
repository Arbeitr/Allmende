'use client'

import { useState, useMemo } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Heading } from '@/components/ui/heading'
import { GridViewer } from '@/components/brand/GridViewer'
import type { LayoutSystem, Media } from '@/payload-types'

interface LayoutSystemDisplayProps {
  systems: LayoutSystem[]
  headingLevel?: number
}

export function LayoutSystemDisplay({ systems, headingLevel = 2 }: LayoutSystemDisplayProps) {
  if (systems.length === 0) return null

  // A brand can have several systems (e.g. a duplicated one); show all of them
  const nested = systems.length > 1

  return (
    <div className="space-y-16">
      {systems.map((system) => (
        <div
          key={system.id}
          className={nested ? 'border-t pt-12 first:border-t-0 first:pt-0' : undefined}
        >
          {nested && (
            <Heading level={headingLevel} className="text-2xl font-semibold mb-8">
              {system.name}
            </Heading>
          )}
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
  const subLevel = headingLevel + 1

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

  const hasGrids = system.grids && system.grids.length > 0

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
    'print-other': t('contexts.printOther'),
    signage: t('contexts.signage'),
    packaging: t('contexts.packaging'),
    other: t('contexts.other'),
  }

  return (
    <div className="space-y-16">
      {/* Description */}
      {system.description && (
        <section>
          {showName && (
            <Heading level={headingLevel} className="text-xl font-semibold mb-4">
              {system.name}
            </Heading>
          )}
          <div className="prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={system.description} />
          </div>
        </section>
      )}

      {/* Grids */}
      {hasGrids && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('grids')}
          </Heading>
          <GridViewer grids={system.grids ?? []} headingLevel={headingLevel + 1} />
        </section>
      )}

      {/* Spacing Scale */}
      {hasSpacingScale && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('spacingScale')}
          </Heading>
          <div className="space-y-3">
            {system.spacingScale?.map((space, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <span className="w-12 font-mono text-sm">{space.name}</span>
                <div
                  className="h-6 max-w-full bg-primary/20 border border-primary/40 rounded"
                  style={{ width: `${space.value}${space.unit}` }}
                />
                <span className="font-mono text-sm text-muted-foreground">
                  {space.value}
                  {space.unit}
                </span>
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
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('composition')}
          </Heading>
          <div className="space-y-8">
            {system.compositionRules && (
              <div>
                <Heading level={subLevel} className="text-lg font-medium mb-3">
                  {t('compositionRules')}
                </Heading>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={system.compositionRules} />
                </div>
              </div>
            )}
            {system.whiteSpaceGuidelines && (
              <div>
                <Heading level={subLevel} className="text-lg font-medium mb-3">
                  {t('whiteSpace')}
                </Heading>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={system.whiteSpaceGuidelines} />
                </div>
              </div>
            )}
            {system.alignmentRules && (
              <div>
                <Heading level={subLevel} className="text-lg font-medium mb-3">
                  {t('alignment')}
                </Heading>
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
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('examples')}
          </Heading>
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
              <Heading level={headingLevel} className="font-medium">
                {example.name}
              </Heading>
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
