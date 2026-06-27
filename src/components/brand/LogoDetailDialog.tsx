'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { IconCheck, IconDownload, IconX } from '@tabler/icons-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { RichText } from '@/components/RichText'
import type { LogoSet, Media } from '@/payload-types'

interface LogoDetailDialogProps {
  logo: LogoSet | null
  open: boolean
  onClose: () => void
}

function DownloadButton({ file, label }: { file: Media; label: string }) {
  if (!file.url) return null
  return (
    <Button variant="outline" size="sm" asChild>
      <a href={file.url} download>
        <IconDownload className="mr-1.5 h-3.5 w-3.5" />
        {label}
      </a>
    </Button>
  )
}

export function LogoDetailDialog({ logo, open, onClose }: LogoDetailDialogProps) {
  const [previewBg, setPreviewBg] = useState<string | null>(null)
  const t = useTranslations('logoDetail')
  const tVariant = useTranslations('logoDetail.variant')
  const tFormat = useTranslations('logoDetail.format')
  const tContext = useTranslations('logoDetail.context')

  if (!logo) return null

  const primaryFile = (logo.files?.svg || logo.files?.png) as Media | null

  const hasDimensions =
    logo.dimensions?.minimumSize?.width ||
    logo.dimensions?.minimumSize?.height ||
    logo.dimensions?.aspectRatio ||
    logo.dimensions?.clearSpace ||
    logo.construction?.clearSpaceRatio

  const hasConstruction = logo.construction?.constructionImage || logo.construction?.clearSpaceImage

  const hasResponsiveVersions = logo.responsiveVersions && logo.responsiveVersions.length > 0

  const hasDos = logo.usage?.dos && logo.usage.dos.length > 0
  const hasDonts = logo.usage?.donts && logo.usage.donts.length > 0
  const hasBackgroundColors = logo.usage?.backgroundColors && logo.usage.backgroundColors.length > 0
  const hasUsage = logo.usage?.description || hasDos || hasDonts

  const hasSubdivisions = logo.subdivisionVariants && logo.subdivisionVariants.length > 0

  const variantLabel = logo.variant
    ? tVariant(logo.variant as Parameters<typeof tVariant>[0])
    : null

  const formatLabel = logo.format ? tFormat(logo.format as Parameters<typeof tFormat>[0]) : null

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-3xl p-0"
        style={
          {
            '--tw-enter-translate-x': '0',
            '--tw-enter-translate-y': '0',
            '--tw-exit-translate-x': '0',
            '--tw-exit-translate-y': '0',
          } as React.CSSProperties
        }
      >
        <DialogTitle className="sr-only">{logo.name}</DialogTitle>
        <ScrollArea className="max-h-[85vh]">
          <div className="p-6 space-y-8">
            {/* ── Header: Preview + Name + Badges ── */}
            <div>
              <div
                className={`relative flex h-56 items-center justify-center rounded-lg overflow-hidden transition-colors ${previewBg ? '' : 'bg-muted'}`}
                style={previewBg ? { backgroundColor: previewBg } : undefined}
              >
                {primaryFile?.url ? (
                  <Image
                    src={primaryFile.url}
                    alt={logo.name}
                    fill
                    className="object-contain p-8"
                  />
                ) : (
                  <span className="text-muted-foreground">{t('noPreview')}</span>
                )}
              </div>

              {/* Background color swatches — directly below preview for immediate interactivity */}
              {hasBackgroundColors && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">{t('previewOn')}</span>
                  {logo.usage!.backgroundColors!.map((entry, idx) => {
                    const isActive = previewBg === entry.color
                    return (
                      <button
                        key={entry.id ?? idx}
                        type="button"
                        title={entry.name ? `${entry.name} (${entry.color})` : entry.color}
                        onClick={() => setPreviewBg(isActive ? null : entry.color)}
                        className={`h-7 w-7 rounded-md border-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          isActive
                            ? 'border-primary ring-2 ring-primary/40 scale-110'
                            : 'border-border hover:scale-105'
                        }`}
                        style={{ backgroundColor: entry.color }}
                      >
                        <span className="sr-only">{entry.name ?? entry.color}</span>
                      </button>
                    )
                  })}
                  {previewBg && (
                    <button
                      type="button"
                      onClick={() => setPreviewBg(null)}
                      className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {t('reset')}
                    </button>
                  )}
                </div>
              )}

              <div className="mt-4 flex items-start justify-between gap-4">
                <h2 className="text-xl font-semibold">{logo.name}</h2>
                <div className="flex flex-wrap gap-1.5 shrink-0">
                  {variantLabel && (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                      {variantLabel}
                    </span>
                  )}
                  {formatLabel && (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium">
                      {formatLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* ── Downloads ── */}
            {(logo.files?.svg ||
              logo.files?.png ||
              logo.files?.jpg ||
              logo.files?.eps ||
              logo.files?.pdf) && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">{t('downloads')}</h3>
                  <div className="flex flex-wrap gap-2">
                    {logo.files?.svg && (
                      <DownloadButton file={logo.files.svg as Media} label="SVG" />
                    )}
                    {logo.files?.png && (
                      <DownloadButton file={logo.files.png as Media} label="PNG" />
                    )}
                    {logo.files?.jpg && (
                      <DownloadButton file={logo.files.jpg as Media} label="JPG" />
                    )}
                    {logo.files?.eps && (
                      <DownloadButton file={logo.files.eps as Media} label="EPS" />
                    )}
                    {logo.files?.pdf && (
                      <DownloadButton file={logo.files.pdf as Media} label="PDF" />
                    )}
                  </div>
                </div>
              </>
            )}

            {/* ── Technical Specs ── */}
            {hasDimensions && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">{t('technicalSpecs')}</h3>
                  <div className="space-y-2 text-sm">
                    {logo.dimensions?.minimumSize?.width && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('minimumWidth')}</span>
                        <span className="font-medium">
                          {logo.dimensions.minimumSize.width}
                          {logo.dimensions.minimumSize.unit || 'px'}
                        </span>
                      </div>
                    )}
                    {logo.dimensions?.minimumSize?.height && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('minimumHeight')}</span>
                        <span className="font-medium">
                          {logo.dimensions.minimumSize.height}
                          {logo.dimensions.minimumSize.unit || 'px'}
                        </span>
                      </div>
                    )}
                    {logo.dimensions?.aspectRatio && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('aspectRatio')}</span>
                        <span className="font-medium font-mono">{logo.dimensions.aspectRatio}</span>
                      </div>
                    )}
                    {logo.construction?.clearSpaceRatio && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('clearSpaceRatio')}</span>
                        <span className="font-medium">
                          {logo.construction.clearSpaceRatio}
                          {t('clearSpaceRatioSuffix')}
                        </span>
                      </div>
                    )}
                    {logo.dimensions?.clearSpace && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('clearSpace')}</span>
                        <span className="font-medium">{logo.dimensions.clearSpace}</span>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* ── Construction ── */}
            {hasConstruction && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">{t('construction')}</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {logo.construction?.constructionImage && (
                      <figure>
                        <div className="relative aspect-video rounded-lg overflow-hidden bg-muted border">
                          <Image
                            src={(logo.construction.constructionImage as Media).url!}
                            alt="Construction grid"
                            fill
                            className="object-contain p-2"
                          />
                        </div>
                        <figcaption className="mt-2 text-xs text-muted-foreground text-center">
                          {t('constructionGridCaption')}
                        </figcaption>
                      </figure>
                    )}
                    {logo.construction?.clearSpaceImage && (
                      <figure>
                        <div className="relative aspect-video rounded-lg overflow-hidden bg-muted border">
                          <Image
                            src={(logo.construction.clearSpaceImage as Media).url!}
                            alt="Clear space diagram"
                            fill
                            className="object-contain p-2"
                          />
                        </div>
                        <figcaption className="mt-2 text-xs text-muted-foreground text-center">
                          {t('clearSpaceDiagramCaption')}
                        </figcaption>
                      </figure>
                    )}
                  </div>
                </div>
              </>
            )}

            {/* ── Responsive Versions ── */}
            {hasResponsiveVersions && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">
                    {t('responsiveVersions')} ({logo.responsiveVersions!.length})
                  </h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {logo.responsiveVersions!.map((version) => {
                      const file = version.file as Media
                      return (
                        <div
                          key={version.id}
                          className="flex items-center gap-3 rounded-lg border p-3"
                        >
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded border bg-muted p-1">
                            {file?.url ? (
                              <Image
                                src={file.url}
                                alt={version.name}
                                width={48}
                                height={48}
                                className="h-full w-full object-contain"
                              />
                            ) : (
                              <span className="text-[10px] text-muted-foreground">—</span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">{version.name}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              {version.context && (
                                <span className="rounded bg-muted px-1.5 py-0.5 text-xs">
                                  {tContext(version.context as Parameters<typeof tContext>[0])}
                                </span>
                              )}
                              {(version.minWidth || version.maxWidth) && (
                                <span className="text-xs text-muted-foreground">
                                  {version.minWidth ? `${version.minWidth}px` : ''}
                                  {version.minWidth && version.maxWidth ? ' – ' : ''}
                                  {version.maxWidth ? `${version.maxWidth}px` : ''}
                                </span>
                              )}
                            </div>
                            {file?.url && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="mt-2 h-7 text-xs"
                                asChild
                              >
                                <a href={file.url} download>
                                  <IconDownload className="mr-1 h-3 w-3" />
                                  {t('download')}
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </>
            )}

            {/* ── Usage Guidelines ── */}
            {hasUsage && (
              <>
                <Separator />
                <div className="space-y-6">
                  <h3 className="text-base font-semibold">{t('usageGuidelines')}</h3>

                  {logo.usage?.description && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wide">
                        {t('whenToUse')}
                      </h4>
                      <div className="prose prose-neutral dark:prose-invert max-w-none text-sm">
                        <RichText content={logo.usage.description} />
                      </div>
                    </div>
                  )}

                  {hasDos && (
                    <div>
                      <h4 className="text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wide">
                        {t('dos')}
                      </h4>
                      <ul className="space-y-2">
                        {logo.usage!.dos!.map((item, idx) => {
                          const exampleMedia = item.example as Media | null | undefined
                          return (
                            <li
                              key={item.id ?? idx}
                              className="flex items-start gap-3 rounded-lg border border-green-500/20 bg-green-500/5 p-3"
                            >
                              <IconCheck className="mt-0.5 h-4 w-4 shrink-0 text-green-600 dark:text-green-400" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm">{item.rule}</p>
                              </div>
                              {exampleMedia?.url && (
                                <div className="relative h-14 w-14 shrink-0 rounded overflow-hidden border bg-muted">
                                  <Image
                                    src={exampleMedia.url}
                                    alt="Good example"
                                    fill
                                    className="object-contain"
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
                      <h4 className="text-sm font-medium mb-2 text-muted-foreground uppercase tracking-wide">
                        {t('donts')}
                      </h4>
                      <ul className="space-y-2">
                        {logo.usage!.donts!.map((item, idx) => {
                          const exampleMedia = item.example as Media | null | undefined
                          return (
                            <li
                              key={item.id ?? idx}
                              className="flex items-start gap-3 rounded-lg border border-destructive/20 bg-destructive/5 p-3"
                            >
                              <IconX className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm">{item.rule}</p>
                              </div>
                              {exampleMedia?.url && (
                                <div className="relative h-14 w-14 shrink-0 rounded overflow-hidden border bg-muted">
                                  <Image
                                    src={exampleMedia.url}
                                    alt="Bad example"
                                    fill
                                    className="object-contain"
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
              </>
            )}

            {/* ── Co-Branding Guidelines ── */}
            {logo.cobrandingGuidelines && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">{t('cobrandingGuidelines')}</h3>
                  <div className="prose prose-neutral dark:prose-invert max-w-none text-sm">
                    <RichText content={logo.cobrandingGuidelines} />
                  </div>
                </div>
              </>
            )}

            {/* ── Subdivision Variants ── */}
            {hasSubdivisions && (
              <>
                <Separator />
                <div>
                  <h3 className="text-base font-semibold mb-3">
                    {t('subdivisionVariants')} ({logo.subdivisionVariants!.length})
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {logo.subdivisionVariants!.map((variant) => {
                      const variantFile = (variant.files?.svg || variant.files?.png) as Media | null
                      return (
                        <div key={variant.id} className="rounded-lg border overflow-hidden">
                          {/* Preview */}
                          <div className="relative flex h-32 items-center justify-center bg-muted p-4">
                            {variantFile?.url ? (
                              <Image
                                src={variantFile.url}
                                alt={variant.name}
                                fill
                                className="object-contain p-3"
                              />
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                {t('noPreview')}
                              </span>
                            )}
                          </div>
                          {/* Info */}
                          <div className="p-3">
                            <p className="font-medium text-sm">{variant.name}</p>
                            {variant.description && (
                              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2">
                                {variant.description}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {variant.files?.svg && (
                                <DownloadButton file={variant.files.svg as Media} label="SVG" />
                              )}
                              {variant.files?.png && (
                                <DownloadButton file={variant.files.png as Media} label="PNG" />
                              )}
                              {variant.files?.jpg && (
                                <DownloadButton file={variant.files.jpg as Media} label="JPG" />
                              )}
                              {variant.files?.eps && (
                                <DownloadButton file={variant.files.eps as Media} label="EPS" />
                              )}
                              {variant.files?.pdf && (
                                <DownloadButton file={variant.files.pdf as Media} label="PDF" />
                              )}
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}
