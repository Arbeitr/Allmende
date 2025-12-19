'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { IconFileDownload, IconAlertTriangle, IconAlertCircle } from '@tabler/icons-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { AssetDetailModal } from './AssetDetailModal'
import type { DownloadableAsset, Media } from '@/payload-types'

interface DownloadableAssetsSectionProps {
  assets: DownloadableAsset[]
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

export function DownloadableAssetsSection({ assets }: DownloadableAssetsSectionProps) {
  const t = useTranslations('assets')
  const tTypes = useTranslations('downloadableAssets.type')
  const tExpiration = useTranslations('downloadableAssets.expiration')
  const tLicense = useTranslations('downloadableAssets.license')
  
  const [selectedAsset, setSelectedAsset] = useState<DownloadableAsset | null>(null)

  if (assets.length === 0) {
    return (
      <section className="mb-12">
        <div className="mb-4 flex items-center gap-2">
          <IconFileDownload className="h-5 w-5 text-primary" />
          <h2 className="text-xl font-semibold">{t('downloadableTemplates')}</h2>
        </div>
        <Card>
          <CardContent className="py-8 text-center text-muted-foreground">
            {t('noDownloadableAssets')}
          </CardContent>
        </Card>
      </section>
    )
  }

  // Group assets by type
  const assetsByType = assets.reduce((acc, asset) => {
    const type = asset.type || 'other'
    if (!acc[type]) acc[type] = []
    acc[type].push(asset)
    return acc
  }, {} as Record<string, DownloadableAsset[]>)

  return (
    <section className="mb-12">
      <div className="mb-4 flex items-center gap-2">
        <IconFileDownload className="h-5 w-5 text-primary" />
        <h2 className="text-xl font-semibold">{t('downloadableTemplates')}</h2>
      </div>

      <div className="space-y-8">
        {Object.entries(assetsByType).map(([type, typeAssets]) => (
          <div key={type}>
            <h3 className="mb-3 text-lg font-medium text-muted-foreground">
              {tTypes(type as any)}
            </h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {typeAssets.map((asset) => {
                const expiration = getExpirationStatus(asset.license?.expirationDate)
                const previewImage = asset.previewImage as Media | null
                const fileCount = asset.templateFiles?.length || 0
                
                return (
                  <Card 
                    key={asset.id} 
                    className="group cursor-pointer transition-shadow hover:shadow-md"
                    onClick={() => setSelectedAsset(asset)}
                  >
                    {/* Preview Image */}
                    {previewImage?.url && (
                      <div className="relative aspect-video overflow-hidden rounded-t-lg bg-muted">
                        <img
                          src={previewImage.url}
                          alt={asset.name}
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                        {/* Expiration Badge Overlay */}
                        {expiration.status !== 'valid' && (
                          <div className="absolute right-2 top-2">
                            {expiration.status === 'expired' ? (
                              <Badge variant="destructive" className="gap-1">
                                <IconAlertCircle className="h-3 w-3" />
                                {tExpiration('expired')}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="gap-1 bg-amber-100 text-amber-800">
                                <IconAlertTriangle className="h-3 w-3" />
                                {expiration.daysUntil === 0 
                                  ? tExpiration('warningToday')
                                  : expiration.daysUntil === 1
                                  ? tExpiration('warningTomorrow')
                                  : tExpiration('warning', { days: expiration.daysUntil ?? 0 })}
                              </Badge>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-base">{asset.name}</CardTitle>
                        {asset.license?.usageScope && (
                          <Badge variant="outline" className="shrink-0 text-xs">
                            {tLicense(`usageScopeOptions.${asset.license.usageScope}` as any)}
                          </Badge>
                        )}
                      </div>
                      <CardDescription>
                        {fileCount} {t('files')}
                        {asset.specifications?.dimensions?.width && asset.specifications?.dimensions?.height && (
                          <> • {asset.specifications.dimensions.width}×{asset.specifications.dimensions.height} {asset.specifications.dimensions.unit}</>
                        )}
                      </CardDescription>
                    </CardHeader>
                    
                    <CardContent className="pt-0">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="w-full"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedAsset(asset)
                        }}
                      >
                        {t('viewDetails')}
                      </Button>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Detail Modal */}
      {selectedAsset && (
        <AssetDetailModal
          asset={selectedAsset}
          open={!!selectedAsset}
          onClose={() => setSelectedAsset(null)}
        />
      )}
    </section>
  )
}
