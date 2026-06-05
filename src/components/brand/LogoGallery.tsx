'use client'

import Image from 'next/image'
import { IconDownload } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import type { LogoSet, Media } from '@/payload-types'

interface LogoGalleryProps {
  logos: LogoSet[]
}

export function LogoGallery({ logos }: LogoGalleryProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      {logos.map((logo) => {
        const primaryFile = (logo.files?.svg || logo.files?.png) as Media | null

        return (
          <div key={logo.id} className="rounded-lg border overflow-hidden">
            {/* Logo Preview */}
            <div className="relative flex h-48 items-center justify-center bg-muted p-8">
              {primaryFile?.url ? (
                <Image src={primaryFile.url} alt={logo.name} fill className="object-contain p-4" />
              ) : (
                <span className="text-muted-foreground">No preview</span>
              )}
            </div>

            {/* Logo Info */}
            <div className="p-4">
              <h4 className="font-medium">{logo.name}</h4>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="rounded bg-muted px-2 py-0.5 text-xs">{logo.variant}</span>
                <span className="rounded bg-muted px-2 py-0.5 text-xs">{logo.format}</span>
              </div>

              {/* Dimensions */}
              {logo.dimensions?.minimumSize?.width && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Min size: {logo.dimensions.minimumSize.width}
                  {logo.dimensions.minimumSize.unit || 'px'}
                  {logo.dimensions.minimumSize.height &&
                    ` × ${logo.dimensions.minimumSize.height}${logo.dimensions.minimumSize.unit || 'px'}`}
                </p>
              )}

              {/* Download buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                {logo.files?.svg && <DownloadButton file={logo.files.svg as Media} label="SVG" />}
                {logo.files?.png && <DownloadButton file={logo.files.png as Media} label="PNG" />}
                {logo.files?.eps && <DownloadButton file={logo.files.eps as Media} label="EPS" />}
                {logo.files?.pdf && <DownloadButton file={logo.files.pdf as Media} label="PDF" />}
              </div>

              {/* Subdivision Variants */}
              {logo.subdivisionVariants && logo.subdivisionVariants.length > 0 && (
                <Accordion type="single" collapsible className="mt-4 border-t pt-2">
                  <AccordionItem value="subdivisions" className="border-none">
                    <AccordionTrigger className="py-2 text-sm font-medium hover:no-underline">
                      Subdivision Variants ({logo.subdivisionVariants.length})
                    </AccordionTrigger>
                    <AccordionContent className="pb-0">
                      <div className="space-y-3 pt-1">
                        {logo.subdivisionVariants.map((variant) => {
                          const variantFile = (variant.files?.svg ||
                            variant.files?.png) as Media | null
                          return (
                            <div
                              key={variant.id}
                              className="flex items-center gap-3 rounded-md border p-3"
                            >
                              {/* Compact thumbnail */}
                              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded border bg-muted p-1">
                                {variantFile?.url ? (
                                  <Image
                                    src={variantFile.url}
                                    alt={variant.name}
                                    width={56}
                                    height={56}
                                    className="h-full w-full object-contain"
                                  />
                                ) : (
                                  <span className="text-[10px] text-muted-foreground">
                                    No preview
                                  </span>
                                )}
                              </div>

                              {/* Variant info + downloads */}
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium">{variant.name}</p>
                                {variant.description && (
                                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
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
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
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
