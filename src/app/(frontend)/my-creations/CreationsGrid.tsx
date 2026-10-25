'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useTranslations, useFormatter } from 'next-intl'
import { IconEdit, IconTrash, IconDownload, IconClock } from '@tabler/icons-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import type { UserCreation } from '@/payload-types'

interface CreationsGridProps {
  creations: UserCreation[]
}

export function CreationsGrid({ creations }: CreationsGridProps) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {creations.map((creation) => (
        <CreationCard key={creation.id} creation={creation} />
      ))}
    </div>
  )
}

function CreationCard({ creation }: { creation: UserCreation }) {
  const thumbnail = typeof creation.thumbnail === 'object' ? creation.thumbnail : null
  const template = typeof creation.template === 'object' ? creation.template : null
  const t = useTranslations('creations')
  const tc = useTranslations('common')
  const format = useFormatter()

  const statusColors = {
    draft: 'bg-yellow-100 text-yellow-800',
    final: 'bg-green-100 text-green-800',
    exported: 'bg-blue-100 text-blue-800',
  }

  const statusLabels = {
    draft: t('status.draft'),
    final: t('status.final'),
    exported: t('status.exported'),
  }

  const handleDelete = async () => {
    if (!confirm(t('confirmDelete'))) return

    try {
      const response = await fetch(`/api/user-creations/${creation.id}`, {
        method: 'DELETE',
      })
      if (response.ok) {
        window.location.reload()
      }
    } catch (error) {
      console.error('Failed to delete:', error)
    }
  }

  return (
    <Card className="group overflow-hidden transition-all hover:shadow-lg">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        {thumbnail?.url ? (
          <Image
            src={thumbnail.url}
            alt={creation.name}
            fill
            // Optimizer fetches without the user's session; access-controlled media would 403
            unoptimized
            className="object-contain p-3 drop-shadow-sm transition-transform group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <span className="text-sm">{tc('noPreview')}</span>
          </div>
        )}

        {/* Status badge */}
        {creation.status && (
          <span
            className={`absolute left-2 top-2 rounded px-2 py-0.5 text-xs font-medium ${statusColors[creation.status]}`}
          >
            {statusLabels[creation.status]}
          </span>
        )}

        {/* Hover overlay */}
        <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
          <Button size="sm" asChild>
            <Link href={`/my-creations/${creation.id}/edit`}>
              <IconEdit className="mr-1 h-4 w-4" />
              {tc('edit')}
            </Link>
          </Button>
          <Button size="sm" variant="secondary" onClick={handleDelete}>
            <IconTrash className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <CardContent className="p-4">
        <h3 className="font-medium line-clamp-1">{creation.name}</h3>
        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
          {template && (
            <span className="rounded bg-muted px-2 py-0.5">
              {tc('from')}: {template.name}
            </span>
          )}
        </div>
        <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
          <IconClock className="h-3 w-3" />
          <span>
            {tc('updated')} {format.dateTime(new Date(creation.updatedAt), { dateStyle: 'medium' })}
          </span>
        </div>
        {creation.exports && creation.exports.length > 0 && (
          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
            <IconDownload className="h-3 w-3" />
            <span>
              {creation.exports.length}{' '}
              {creation.exports.length !== 1 ? tc('exports') : tc('export')}
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
