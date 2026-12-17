'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useTranslations } from 'next-intl'
import { IconEdit, IconClock } from '@tabler/icons-react'
import type { Template, Brand, Media } from '@/payload-types'

interface TemplateListGridProps {
  templates: Template[]
}

export function TemplateListGrid({ templates }: TemplateListGridProps) {
  const t = useTranslations('templateBuilder')

  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {templates.map((template) => {
        const brand = template.brand as Brand | null
        const thumbnail = template.thumbnail as Media | null
        const thumbnailUrl = thumbnail?.url || null

        return (
          <Link
            key={template.id}
            href={`/template-builder/${template.id}`}
            className="group relative overflow-hidden rounded-lg border bg-card transition-all hover:border-primary hover:shadow-lg"
          >
            {/* Thumbnail */}
            <div className="relative aspect-video bg-muted">
              {thumbnailUrl ? (
                <Image
                  src={thumbnailUrl}
                  alt={template.name}
                  fill
                  // Optimizer fetches without the user's session; access-controlled media would 403
                  unoptimized
                  className="object-contain p-3 drop-shadow-sm transition-transform group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <div className="text-4xl font-bold opacity-20">
                      {template.format?.width || 0} × {template.format?.height || 0}
                    </div>
                  </div>
                </div>
              )}

              {/* Status Badge */}
              <div className="absolute left-2 top-2">
                <span
                  className={`inline-flex items-center rounded-full px-2 py-1 text-xs font-medium ${
                    template.status === 'published'
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                      : template.status === 'draft'
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
                        : 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
                  }`}
                >
                  {template.status}
                </span>
              </div>

              {/* Edit Overlay */}
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                <div className="flex items-center gap-2 text-white">
                  <IconEdit className="h-5 w-5" />
                  <span className="font-medium">Edit in Builder</span>
                </div>
              </div>
            </div>

            {/* Info */}
            <div className="p-4">
              <h3 className="font-semibold line-clamp-1">{template.name}</h3>
              {brand && (
                <p className="mt-1 text-sm text-muted-foreground line-clamp-1">{brand.name}</p>
              )}
              <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                <IconClock className="h-3 w-3" />
                <span>
                  {t('lastModified')}: {new Date(template.updatedAt).toLocaleDateString()}
                </span>
              </div>
              {template.format && (
                <div className="mt-1 text-xs text-muted-foreground">
                  {template.format.width} × {template.format.height} px
                  {template.format.preset && template.format.preset !== 'custom' && (
                    <span className="ml-1">• {template.format.preset}</span>
                  )}
                </div>
              )}
            </div>
          </Link>
        )
      })}
    </div>
  )
}
