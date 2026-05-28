'use client'

import { useTranslations } from 'next-intl'
import {
  IconX,
  IconDownload,
  IconAlertTriangle,
  IconAlertCircle,
  IconFileTypePdf,
  IconFileTypeDoc,
  IconFileTypePpt,
  IconFile,
  IconBrandFigma,
  IconPhoto,
  IconCode,
} from '@tabler/icons-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import type { DownloadableAsset, Media, DownloadableAsset as DAType } from '@/payload-types'

interface AssetDetailModalProps {
  asset: DownloadableAsset
  open: boolean
  onClose: () => void
}

// Helper to get file icon based on format
function getFileIcon(format: string) {
  switch (format) {
    case 'pdf':
      return IconFileTypePdf
    case 'word':
    case 'google-docs':
      return IconFileTypeDoc
    case 'powerpoint':
    case 'google-slides':
      return IconFileTypePpt
    case 'figma':
    case 'sketch':
      return IconBrandFigma
    case 'png':
    case 'svg':
    case 'photoshop':
    case 'illustrator':
      return IconPhoto
    case 'html':
      return IconCode
    default:
      return IconFile
  }
}

// Helper to get format display name
function getFormatLabel(format: string): string {
  const labels: Record<string, string> = {
    indesign: 'InDesign',
    illustrator: 'Illustrator',
    photoshop: 'Photoshop',
    pdf: 'PDF',
    word: 'Word',
    powerpoint: 'PowerPoint',
    excel: 'Excel',
    'google-docs': 'Google Docs',
    'google-slides': 'Google Slides',
    figma: 'Figma',
    canva: 'Canva',
    sketch: 'Sketch',
    html: 'HTML',
    png: 'PNG',
    svg: 'SVG',
    zip: 'ZIP',
  }
  return labels[format] || format
}

// Helper to check expiration status
function getExpirationStatus(expirationDate: string | null | undefined): {
  status: 'valid' | 'warning' | 'expired'
  daysUntil: number | null
} {
  if (!expirationDate) return { status: 'valid', daysUntil: null }

  const expDate = new Date(expirationDate)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  expDate.setHours(0, 0, 0, 0)

  const diffTime = expDate.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))

  if (diffDays < 0) return { status: 'expired', daysUntil: diffDays }
  if (diffDays <= 7) return { status: 'warning', daysUntil: diffDays }
  return { status: 'valid', daysUntil: diffDays }
}

export function AssetDetailModal({ asset, open, onClose }: AssetDetailModalProps) {
  const t = useTranslations('assets')
  const tTypes = useTranslations('downloadableAssets.type')
  const tExpiration = useTranslations('downloadableAssets.expiration')
  const tLicense = useTranslations('downloadableAssets.license')
  const tVersioning = useTranslations('downloadableAssets.versioning')
  const tFileMetadata = useTranslations('downloadableAssets.fileMetadata')
  const tOutputType = useTranslations('downloadableAssets.outputType')

  const previewImage = asset.previewImage as Media | null
  const expiration = getExpirationStatus(asset.license?.expirationDate)
  const specs = asset.specifications
  const files = asset.templateFiles || []

  const hasSpecContent = !!(
    specs &&
    ((specs.dimensions?.width && specs.dimensions?.height) ||
      specs.colorMode ||
      specs.resolution ||
      specs.bleed ||
      specs.safeZone)
  )

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <div className="flex items-start justify-between">
            <div>
              <DialogTitle className="text-xl">{asset.name}</DialogTitle>
              <p className="mt-1 text-sm text-muted-foreground">
                {tTypes(asset.type as any)}
                {asset.versioning?.version && <> • v{asset.versioning.version}</>}
                {asset.versioning?.lastUpdated && (
                  <> • {new Date(asset.versioning.lastUpdated).toLocaleDateString()}</>
                )}
              </p>
            </div>
          </div>
        </DialogHeader>

        {/* Preview Image */}
        {previewImage?.url && (
          <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
            <img src={previewImage.url} alt={asset.name} className="h-full w-full object-contain" />
          </div>
        )}

        {/* Expiration Warning */}
        {expiration.status !== 'valid' && (
          <div
            className={`flex items-center gap-2 rounded-lg p-3 ${
              expiration.status === 'expired'
                ? 'bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200'
                : 'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
            }`}
          >
            {expiration.status === 'expired' ? (
              <IconAlertCircle className="h-5 w-5" />
            ) : (
              <IconAlertTriangle className="h-5 w-5" />
            )}
            <span className="font-medium">
              {expiration.status === 'expired'
                ? tExpiration('expired')
                : expiration.daysUntil === 0
                  ? tExpiration('warningToday')
                  : expiration.daysUntil === 1
                    ? tExpiration('warningTomorrow')
                    : tExpiration('warning', { days: expiration.daysUntil ?? 0 })}
            </span>
          </div>
        )}

        {/* License & Scope Badges */}
        <div className="flex flex-wrap gap-2">
          {asset.license?.usageScope && (
            <Badge variant="outline">
              {tLicense(`usageScopeOptions.${asset.license.usageScope}` as any)}
            </Badge>
          )}
          {asset.license?.approvalRequired && (
            <Badge variant="secondary">{tLicense('approvalRequired')}</Badge>
          )}
          {asset.license?.territories?.map((territory) => (
            <Badge key={territory} variant="outline">
              {tLicense(`territoryOptions.${territory}` as any)}
            </Badge>
          ))}
          {asset.outputType?.map((output) => (
            <Badge key={output} variant="outline">
              {tOutputType(output as any)}
            </Badge>
          ))}
        </div>

        {/* Specifications */}
        {hasSpecContent && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 font-semibold">{t('specifications')}</h3>
              <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
                {specs.dimensions?.width && specs.dimensions?.height && (
                  <div>
                    <dt className="text-muted-foreground">{t('dimensions')}</dt>
                    <dd className="font-medium">
                      {specs.dimensions.width} × {specs.dimensions.height} {specs.dimensions.unit}
                    </dd>
                  </div>
                )}
                {specs.colorMode && (
                  <div>
                    <dt className="text-muted-foreground">{t('colorMode')}</dt>
                    <dd className="font-medium uppercase">{specs.colorMode}</dd>
                  </div>
                )}
                {specs.resolution && (
                  <div>
                    <dt className="text-muted-foreground">{t('resolution')}</dt>
                    <dd className="font-medium">{specs.resolution}</dd>
                  </div>
                )}
                {specs.bleed && (
                  <div>
                    <dt className="text-muted-foreground">{t('bleed')}</dt>
                    <dd className="font-medium">{specs.bleed}</dd>
                  </div>
                )}
                {specs.safeZone && (
                  <div>
                    <dt className="text-muted-foreground">{t('safeZone')}</dt>
                    <dd className="font-medium">{specs.safeZone}</dd>
                  </div>
                )}
              </div>
            </div>
          </>
        )}

        {/* Files */}
        {files.length > 0 && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 font-semibold">{t('files')}</h3>
              <div className="space-y-3">
                {files.map((file, index) => {
                  const FileIcon = getFileIcon(file.format)
                  const mediaFile = file.file as Media | null
                  const metadata = file.fileMetadata

                  return (
                    <div key={index} className="flex items-start gap-4 rounded-lg border p-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <FileIcon className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{getFormatLabel(file.format)}</span>
                          {file.description && (
                            <span className="text-sm text-muted-foreground">
                              — {file.description}
                            </span>
                          )}
                        </div>

                        {/* File Metadata */}
                        {metadata && (
                          <div className="mt-2 space-y-1 text-sm text-muted-foreground">
                            {metadata.softwareVersion && (
                              <p>
                                {tFileMetadata('softwareVersion')}: {metadata.softwareVersion}
                              </p>
                            )}
                            {metadata.linkedAssets && (
                              <p>{tFileMetadata(`linkedAssets.${metadata.linkedAssets}` as any)}</p>
                            )}
                            {metadata.fontsUsed && metadata.fontsUsed.length > 0 && (
                              <div>
                                <span>{tFileMetadata('fontsUsed')}:</span>
                                <ul className="ml-4 list-disc">
                                  {metadata.fontsUsed.map((font, fontIndex) => (
                                    <li key={fontIndex}>
                                      {font.fontName}
                                      {font.fontSource && (
                                        <span className="ml-1 text-xs">
                                          ({tFileMetadata(`fontSource.${font.fontSource}` as any)})
                                        </span>
                                      )}
                                      {font.downloadUrl && (
                                        <a
                                          href={font.downloadUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="ml-2 text-primary underline"
                                        >
                                          ↗
                                        </a>
                                      )}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Download Button */}
                      {mediaFile?.url && (
                        <Button size="sm" variant="outline" asChild className="shrink-0">
                          <a href={mediaFile.url} download>
                            <IconDownload className="mr-1 h-4 w-4" />
                            {t('download')}
                          </a>
                        </Button>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* Usage Guidelines */}
        {asset.usageGuidelines && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 font-semibold">{t('usageGuidelines')}</h3>
              <div className="prose prose-sm dark:prose-invert max-w-none">
                {/* Render rich text - simplified version */}
                <div className="text-sm text-muted-foreground">
                  {typeof asset.usageGuidelines === 'object' &&
                    (asset.usageGuidelines as any)?.root?.children?.map(
                      (node: any, index: number) => (
                        <p key={index}>{node.children?.map((child: any) => child.text).join('')}</p>
                      ),
                    )}
                </div>
              </div>
            </div>
          </>
        )}

        {/* License Restrictions */}
        {(asset.license?.restrictions || asset.license?.legalNotes) && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 font-semibold">{tLicense('title')}</h3>
              {asset.license.restrictions && (
                <div className="mb-2">
                  <dt className="text-sm text-muted-foreground">{tLicense('restrictions')}</dt>
                  <dd className="text-sm">{asset.license.restrictions}</dd>
                </div>
              )}
              {asset.license.legalNotes && (
                <div>
                  <dt className="text-sm text-muted-foreground">{tLicense('legalNotes')}</dt>
                  <dd className="text-sm">{asset.license.legalNotes}</dd>
                </div>
              )}
            </div>
          </>
        )}

        {/* Related Assets */}
        {asset.versioning?.relatedAssets && asset.versioning.relatedAssets.length > 0 && (
          <>
            <Separator />
            <div>
              <h3 className="mb-3 font-semibold">{t('relatedAssets')}</h3>
              <div className="flex flex-wrap gap-2">
                {asset.versioning.relatedAssets.map((related) => {
                  const relatedAsset = related as DownloadableAsset
                  return (
                    <Badge key={relatedAsset.id} variant="secondary">
                      {relatedAsset.name}
                    </Badge>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* Close Button */}
        <div className="flex justify-end pt-4">
          <Button variant="outline" onClick={onClose}>
            {t('closeModal')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
