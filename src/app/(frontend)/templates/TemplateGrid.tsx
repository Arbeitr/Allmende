'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { IconEye, IconEdit } from '@tabler/icons-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { Template, Media } from '@/payload-types'
import { CATEGORY_KEYS, FORMAT_KEYS } from './template-labels'

interface TemplateGridProps {
  templates: Template[]
}

export function TemplateGrid({ templates }: TemplateGridProps) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {templates.map((template) => (
        <TemplateCard key={template.id} template={template} />
      ))}
    </div>
  )
}

function TemplateCard({ template }: { template: Template }) {
  const t = useTranslations('templates')
  const tCommon = useTranslations('common')
  const thumbnail = template.thumbnail as Media | null
  const preset = template.format?.preset
  const formatKey = preset ? FORMAT_KEYS[preset] : undefined
  const formatLabel = formatKey
    ? t(`formats.${formatKey}`)
    : preset
      ? preset.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : `${template.format?.width}×${template.format?.height}`

  return (
    <Card className="group overflow-hidden transition-all hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {thumbnail?.url ? (
          <Image
            src={thumbnail.url}
            alt={template.name}
            fill
            // Optimizer fetches without the user's session; access-controlled media would 403
            unoptimized
            className="object-contain p-3 drop-shadow-sm transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <span className="text-sm">{tCommon('noPreview')}</span>
          </div>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
          <Button size="sm" variant="secondary" asChild>
            <Link href={`/templates/${template.id}/preview`}>
              <IconEye className="mr-1 h-4 w-4" />
              {t('preview')}
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link href={`/templates/${template.id}/edit`}>
              <IconEdit className="mr-1 h-4 w-4" />
              {t('use')}
            </Link>
          </Button>
        </div>
      </div>

      <CardContent className="p-4">
        <h3 className="font-medium line-clamp-1">{template.name}</h3>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="rounded bg-muted px-2 py-0.5">
            {t(`categories.${CATEGORY_KEYS[template.category]}`)}
          </span>
          <span>{formatLabel}</span>
        </div>
        {template.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{template.description}</p>
        )}
      </CardContent>
    </Card>
  )
}
