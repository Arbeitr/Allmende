import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { RichText } from '@/components/RichText'
import {
  IconCheck,
  IconX,
  IconCamera,
  IconBulb,
  IconColorFilter,
  IconLayoutGrid,
  IconUsers,
} from '@tabler/icons-react'
import { Heading } from '@/components/ui/heading'
import type { ImageryGuideline, Media } from '@/payload-types'

interface ImageryDisplayProps {
  guidelines: ImageryGuideline[]
  headingLevel?: number
}

export function ImageryDisplay({ guidelines, headingLevel = 2 }: ImageryDisplayProps) {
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
          {nested && (
            <Heading level={headingLevel} className="text-2xl font-semibold mb-8">
              {guideline.name}
            </Heading>
          )}
          <ImagerySet
            guideline={guideline}
            headingLevel={nested ? headingLevel + 1 : headingLevel}
          />
        </div>
      ))}
    </div>
  )
}

function ImagerySet({
  guideline,
  headingLevel,
}: {
  guideline: ImageryGuideline
  headingLevel: number
}) {
  const t = useTranslations('imagery')
  const subLevel = headingLevel + 1

  const hasPhotography = !!(
    guideline.photographyDirection?.style ||
    guideline.photographyDirection?.lighting ||
    guideline.photographyDirection?.colorGrading ||
    guideline.photographyDirection?.composition ||
    guideline.photographyDirection?.subjectGuidelines
  )

  const hasDiversity = !!(
    (guideline.diversityGuidelines?.principles?.length ?? 0) > 0 ||
    guideline.diversityGuidelines?.guidelines ||
    (guideline.diversityGuidelines?.avoidList?.length ?? 0) > 0
  )

  const hasIllustration = !!(
    guideline.illustrationStyle?.style ||
    guideline.illustrationStyle?.colorUsage ||
    guideline.illustrationStyle?.lineWeight ||
    (guideline.illustrationStyle?.examples?.length ?? 0) > 0
  )

  const hasDataViz = !!(
    guideline.dataVisualization?.chartStyles ||
    guideline.dataVisualization?.colorUsage ||
    guideline.dataVisualization?.accessibilityNotes ||
    (guideline.dataVisualization?.examples?.length ?? 0) > 0
  )

  const hasPatterns = !!(
    guideline.patternsTextures?.guidelines || (guideline.patternsTextures?.library?.length ?? 0) > 0
  )

  const hasGoodExamples = (guideline.goodExamples?.length ?? 0) > 0
  const hasBadExamples = (guideline.badExamples?.length ?? 0) > 0
  const hasExamples = hasGoodExamples || hasBadExamples

  const hasTips = !!(guideline.practicalTips || (guideline.imageSearchKeywords?.length ?? 0) > 0)

  return (
    <div className="space-y-16">
      {/* Overview */}
      {guideline.overview && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-4">
            {t('overview')}
          </Heading>
          <div className="rounded-lg border-l-4 border-primary bg-muted/40 px-5 py-4 prose prose-neutral dark:prose-invert max-w-none">
            <RichText content={guideline.overview} />
          </div>
        </section>
      )}

      {/* Photography Direction */}
      {hasPhotography && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('photography')}
          </Heading>
          <div className="grid gap-4 sm:grid-cols-2">
            {guideline.photographyDirection?.style && (
              <div className="rounded-lg border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <IconCamera className="h-4 w-4 text-primary shrink-0" />
                  <Heading
                    level={subLevel}
                    className="font-semibold text-sm uppercase tracking-wide text-muted-foreground"
                  >
                    {t('style')}
                  </Heading>
                </div>
                <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.photographyDirection.style} />
                </div>
              </div>
            )}
            {guideline.photographyDirection?.lighting && (
              <div className="rounded-lg border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <IconBulb className="h-4 w-4 text-primary shrink-0" />
                  <Heading
                    level={subLevel}
                    className="font-semibold text-sm uppercase tracking-wide text-muted-foreground"
                  >
                    {t('lighting')}
                  </Heading>
                </div>
                <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.photographyDirection.lighting} />
                </div>
              </div>
            )}
            {guideline.photographyDirection?.colorGrading && (
              <div className="rounded-lg border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <IconColorFilter className="h-4 w-4 text-primary shrink-0" />
                  <Heading
                    level={subLevel}
                    className="font-semibold text-sm uppercase tracking-wide text-muted-foreground"
                  >
                    {t('colorGrading')}
                  </Heading>
                </div>
                <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.photographyDirection.colorGrading} />
                </div>
              </div>
            )}
            {guideline.photographyDirection?.composition && (
              <div className="rounded-lg border bg-card p-5">
                <div className="flex items-center gap-2 mb-3">
                  <IconLayoutGrid className="h-4 w-4 text-primary shrink-0" />
                  <Heading
                    level={subLevel}
                    className="font-semibold text-sm uppercase tracking-wide text-muted-foreground"
                  >
                    {t('composition')}
                  </Heading>
                </div>
                <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.photographyDirection.composition} />
                </div>
              </div>
            )}
            {guideline.photographyDirection?.subjectGuidelines && (
              <div className="rounded-lg border bg-card p-5 sm:col-span-2">
                <div className="flex items-center gap-2 mb-3">
                  <IconUsers className="h-4 w-4 text-primary shrink-0" />
                  <Heading
                    level={subLevel}
                    className="font-semibold text-sm uppercase tracking-wide text-muted-foreground"
                  >
                    {t('subjects')}
                  </Heading>
                </div>
                <div className="prose prose-sm prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.photographyDirection.subjectGuidelines} />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Diversity & Inclusion */}
      {hasDiversity && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('diversity')}
          </Heading>
          <div className="space-y-6">
            {guideline.diversityGuidelines?.principles &&
              guideline.diversityGuidelines.principles.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {guideline.diversityGuidelines.principles.map((principle, idx) => (
                    <div key={idx} className="rounded-lg border bg-card p-4">
                      <Heading level={subLevel} className="font-medium">
                        {principle.title}
                      </Heading>
                      {principle.description && (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {principle.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            {guideline.diversityGuidelines?.guidelines && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.diversityGuidelines.guidelines} />
              </div>
            )}
            {guideline.diversityGuidelines?.avoidList &&
              guideline.diversityGuidelines.avoidList.length > 0 && (
                <div>
                  <Heading level={subLevel} className="text-lg font-medium mb-3">
                    {t('badExamples')}
                  </Heading>
                  <ul className="space-y-2">
                    {guideline.diversityGuidelines.avoidList.map((item, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3"
                      >
                        <IconX className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                        <div>
                          <span className="font-medium">{item.item}</span>
                          {item.reason && (
                            <p className="mt-1 text-sm text-muted-foreground">{item.reason}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </section>
      )}

      {/* Illustration Style */}
      {hasIllustration && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('illustrations')}
          </Heading>
          <div className="space-y-6">
            {guideline.illustrationStyle?.style && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.illustrationStyle.style} />
              </div>
            )}
            {guideline.illustrationStyle?.colorUsage && (
              <div>
                <Heading
                  level={subLevel}
                  className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3"
                >
                  {t('colorGrading')}
                </Heading>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.illustrationStyle.colorUsage} />
                </div>
              </div>
            )}
            {guideline.illustrationStyle?.lineWeight && (
              <div className="rounded-lg border bg-card p-4">
                <span className="text-sm text-muted-foreground">Line Weight:</span>
                <span className="ml-2 font-mono">{guideline.illustrationStyle.lineWeight}</span>
              </div>
            )}
            {guideline.illustrationStyle?.examples &&
              guideline.illustrationStyle.examples.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {guideline.illustrationStyle.examples.map((example, idx) => {
                    const media = example.image as Media
                    return (
                      <figure key={idx} className="rounded-lg border overflow-hidden">
                        {media?.url && (
                          <Image
                            src={media.url}
                            alt={example.caption || 'Illustration example'}
                            width={media.width ?? 800}
                            height={media.height ?? 600}
                            className="w-full h-auto max-h-[480px] object-contain"
                          />
                        )}
                        {example.caption && (
                          <figcaption className="p-3 text-sm text-muted-foreground">
                            {example.caption}
                          </figcaption>
                        )}
                      </figure>
                    )
                  })}
                </div>
              )}
          </div>
        </section>
      )}

      {/* Data Visualization */}
      {hasDataViz && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('dataVisualization')}
          </Heading>
          <div className="space-y-6">
            {guideline.dataVisualization?.chartStyles && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.dataVisualization.chartStyles} />
              </div>
            )}
            {guideline.dataVisualization?.colorUsage && (
              <div>
                <Heading
                  level={subLevel}
                  className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3"
                >
                  {t('colorGrading')}
                </Heading>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.dataVisualization.colorUsage} />
                </div>
              </div>
            )}
            {guideline.dataVisualization?.accessibilityNotes && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
                <Heading level={subLevel} className="text-lg font-medium mb-3">
                  Accessibility
                </Heading>
                <div className="prose prose-neutral dark:prose-invert max-w-none">
                  <RichText content={guideline.dataVisualization.accessibilityNotes} />
                </div>
              </div>
            )}
            {guideline.dataVisualization?.examples &&
              guideline.dataVisualization.examples.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {guideline.dataVisualization.examples.map((example, idx) => {
                    const media = example.image as Media
                    return (
                      <figure key={idx} className="rounded-lg border overflow-hidden">
                        {media?.url && (
                          <Image
                            src={media.url}
                            alt={example.caption || 'Chart example'}
                            width={media.width ?? 800}
                            height={media.height ?? 600}
                            className="w-full h-auto max-h-[480px] object-contain"
                          />
                        )}
                        <figcaption className="p-3">
                          {example.chartType && (
                            <span className="inline-block rounded bg-muted px-2 py-0.5 text-xs mb-2">
                              {example.chartType}
                            </span>
                          )}
                          {example.caption && (
                            <p className="text-sm text-muted-foreground">{example.caption}</p>
                          )}
                        </figcaption>
                      </figure>
                    )
                  })}
                </div>
              )}
          </div>
        </section>
      )}

      {/* Patterns & Textures */}
      {hasPatterns && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('patterns')}
          </Heading>
          <div className="space-y-6">
            {guideline.patternsTextures?.guidelines && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.patternsTextures.guidelines} />
              </div>
            )}
            {guideline.patternsTextures?.library &&
              guideline.patternsTextures.library.length > 0 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {guideline.patternsTextures.library.map((pattern, idx) => {
                    const media = pattern.file as Media
                    return (
                      <div key={idx} className="rounded-lg border overflow-hidden">
                        {media?.url && (
                          <div className="relative aspect-square bg-muted">
                            <Image
                              src={media.url}
                              alt={pattern.name}
                              fill
                              className="object-cover"
                            />
                          </div>
                        )}
                        <div className="p-3">
                          <Heading level={subLevel} className="font-medium">
                            {pattern.name}
                          </Heading>
                          {pattern.usage && (
                            <p className="mt-1 text-sm text-muted-foreground">{pattern.usage}</p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
          </div>
        </section>
      )}

      {/* Good & Bad Examples */}
      {hasExamples && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('goodExamples')} & {t('badExamples')}
          </Heading>
          <div
            className={`grid gap-8 ${hasGoodExamples && hasBadExamples ? 'lg:grid-cols-2' : ''}`}
          >
            {/* Good Examples */}
            {hasGoodExamples && (
              <div>
                <Heading
                  level={subLevel}
                  className="text-lg font-medium mb-4 flex items-center gap-2 text-green-600 dark:text-green-400"
                >
                  <IconCheck className="h-5 w-5" />
                  {t('goodExamples')}
                </Heading>
                <div className="grid gap-4 sm:grid-cols-2">
                  {guideline.goodExamples!.map((example, idx) => {
                    const media = example.image as Media
                    return (
                      <figure
                        key={idx}
                        className="rounded-lg border border-green-200 dark:border-green-800 overflow-hidden flex flex-col"
                      >
                        {media?.url && (
                          <Image
                            src={media.url}
                            alt={example.caption || 'Good example'}
                            width={media.width ?? 800}
                            height={media.height ?? 600}
                            className="w-full h-auto max-h-[480px] object-contain"
                          />
                        )}
                        <figcaption className="p-3 bg-green-50 dark:bg-green-950/30 flex-1">
                          {example.caption && <p className="font-medium">{example.caption}</p>}
                          {example.whyGood && (
                            <p className="mt-1 text-sm text-muted-foreground">{example.whyGood}</p>
                          )}
                        </figcaption>
                      </figure>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Bad Examples */}
            {hasBadExamples && (
              <div>
                <Heading
                  level={subLevel}
                  className="text-lg font-medium mb-4 flex items-center gap-2 text-red-600 dark:text-red-400"
                >
                  <IconX className="h-5 w-5" />
                  {t('badExamples')}
                </Heading>
                <div className="grid gap-4 sm:grid-cols-2">
                  {guideline.badExamples!.map((example, idx) => {
                    const media = example.image as Media
                    return (
                      <figure
                        key={idx}
                        className="rounded-lg border border-red-200 dark:border-red-800 overflow-hidden flex flex-col"
                      >
                        {media?.url && (
                          <Image
                            src={media.url}
                            alt={example.caption || 'Bad example'}
                            width={media.width ?? 800}
                            height={media.height ?? 600}
                            className="w-full h-auto max-h-[480px] object-contain"
                          />
                        )}
                        <figcaption className="p-3 bg-red-50 dark:bg-red-950/30 flex-1">
                          {example.caption && <p className="font-medium">{example.caption}</p>}
                          {example.whyBad && (
                            <p className="mt-1 text-sm text-muted-foreground">{example.whyBad}</p>
                          )}
                        </figcaption>
                      </figure>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Practical Tips */}
      {hasTips && (
        <section>
          <Heading level={headingLevel} className="text-xl font-semibold mb-6">
            {t('tips')}
          </Heading>
          <div className="space-y-6">
            {guideline.practicalTips && (
              <div className="prose prose-neutral dark:prose-invert max-w-none">
                <RichText content={guideline.practicalTips} />
              </div>
            )}
            {guideline.imageSearchKeywords && guideline.imageSearchKeywords.length > 0 && (
              <div>
                <Heading
                  level={subLevel}
                  className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3"
                >
                  {t('searchKeywords')}
                </Heading>
                <div className="flex flex-wrap gap-2">
                  {guideline.imageSearchKeywords.map((kw, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-sm"
                      title={kw.notes || undefined}
                    >
                      {kw.keyword}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
