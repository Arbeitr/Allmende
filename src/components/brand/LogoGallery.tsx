'use client'

import { useState } from 'react'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { IconDownload, IconInfoCircle } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { LogoDetailDialog } from '@/components/brand/LogoDetailDialog'
import { Heading } from '@/components/ui/heading'
import type { LogoSet, Media } from '@/payload-types'

interface LogoGalleryProps {
  logos: LogoSet[]
  headingLevel?: number
}

function DownloadButton({ file, label }: { file: Media; label: string }) {
  if (!file.url) return null
  return (
    <Button variant="outline" size="sm" asChild>
      <a href={file.url} download>
        <IconDownload className="mr-1 h-3 w-3" />
        {label}
      </a>
    </Button>
  )
}

export function LogoGallery({ logos, headingLevel = 2 }: LogoGalleryProps) {
  const [selectedLogo, setSelectedLogo] = useState<LogoSet | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const t = useTranslations('logoDetail')
  const tVariant = useTranslations('logoDetail.variant')
  const tFormat = useTranslations('logoDetail.format')

  function openDetail(logo: LogoSet) {
    setSelectedLogo(logo)
    setDialogOpen(true)
  }

  return (
    <>
      <div className="grid gap-6 md:grid-cols-2">
        {logos.map((logo) => {
          const primaryFile = (logo.files?.svg || logo.files?.png) as Media | null

          return (
            <div
              key={logo.id}
              className="rounded-lg border overflow-hidden cursor-pointer transition-all hover:ring-2 hover:ring-primary/30 hover:border-primary/40"
              onClick={() => openDetail(logo)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  openDetail(logo)
                }
              }}
              aria-label={t('viewDetails', { name: logo.name })}
            >
              {/* Logo Preview */}
              <div className="relative flex h-48 items-center justify-center bg-muted p-8">
                {primaryFile?.url ? (
                  <Image
                    src={primaryFile.url}
                    alt={logo.name}
                    fill
                    className="object-contain p-4"
                  />
                ) : (
                  <span className="text-muted-foreground">{t('noPreview')}</span>
                )}
              </div>

              {/* Logo Info */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <Heading level={headingLevel} className="font-medium">
                    {logo.name}
                  </Heading>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0 mt-0.5">
                    <IconInfoCircle className="h-3.5 w-3.5" />
                    {t('details')}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-2">
                  {logo.variant && (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {tVariant(logo.variant as Parameters<typeof tVariant>[0])}
                    </span>
                  )}
                  {logo.format && (
                    <span className="rounded bg-muted px-2 py-0.5 text-xs">
                      {tFormat(logo.format as Parameters<typeof tFormat>[0])}
                    </span>
                  )}
                </div>

                {/* Dimensions */}
                {logo.dimensions?.minimumSize?.width && (
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t('minSize')}: {logo.dimensions.minimumSize.width}
                    {logo.dimensions.minimumSize.unit || 'px'}
                    {logo.dimensions.minimumSize.height &&
                      ` × ${logo.dimensions.minimumSize.height}${logo.dimensions.minimumSize.unit || 'px'}`}
                  </p>
                )}

                {/* Download buttons — stop propagation so clicks don't open dialog */}
                <div className="mt-4 flex flex-wrap gap-2" onClick={(e) => e.stopPropagation()}>
                  {logo.files?.svg && <DownloadButton file={logo.files.svg as Media} label="SVG" />}
                  {logo.files?.png && <DownloadButton file={logo.files.png as Media} label="PNG" />}
                  {logo.files?.jpg && <DownloadButton file={logo.files.jpg as Media} label="JPG" />}
                  {logo.files?.eps && <DownloadButton file={logo.files.eps as Media} label="EPS" />}
                  {logo.files?.pdf && <DownloadButton file={logo.files.pdf as Media} label="PDF" />}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <LogoDetailDialog
        logo={selectedLogo}
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </>
  )
}
