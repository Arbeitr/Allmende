import Image from 'next/image'
import { IconDownload } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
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
                <Image
                  src={primaryFile.url}
                  alt={logo.name}
                  fill
                  className="object-contain p-4"
                />
              ) : (
                <span className="text-muted-foreground">No preview</span>
              )}
            </div>

            {/* Logo Info */}
            <div className="p-4">
              <h4 className="font-medium">{logo.name}</h4>
              <div className="mt-1 flex flex-wrap gap-2">
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  {logo.variant}
                </span>
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  {logo.format}
                </span>
              </div>

              {/* Dimensions */}
              {logo.dimensions?.minimumSize?.width && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Min size: {logo.dimensions.minimumSize.width}{logo.dimensions.minimumSize.unit || 'px'}
                  {logo.dimensions.minimumSize.height && ` × ${logo.dimensions.minimumSize.height}${logo.dimensions.minimumSize.unit || 'px'}`}
                </p>
              )}

              {/* Download buttons */}
              <div className="mt-4 flex flex-wrap gap-2">
                {logo.files?.svg && (
                  <DownloadButton file={logo.files.svg as Media} label="SVG" />
                )}
                {logo.files?.png && (
                  <DownloadButton file={logo.files.png as Media} label="PNG" />
                )}
                {logo.files?.eps && (
                  <DownloadButton file={logo.files.eps as Media} label="EPS" />
                )}
                {logo.files?.pdf && (
                  <DownloadButton file={logo.files.pdf as Media} label="PDF" />
                )}
              </div>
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
