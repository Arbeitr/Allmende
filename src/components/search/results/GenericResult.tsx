'use client'

import { IconEye, IconPhoto, IconLayout } from '@tabler/icons-react'
import type { SearchResult } from '@/lib/search-types'

interface GenericResultProps {
  result: SearchResult
}

const COLLECTION_ICONS: Record<string, typeof IconEye> = {
  'iconography-guidelines': IconEye,
  'imagery-guidelines': IconPhoto,
  'layout-systems': IconLayout,
}

export function GenericResult({ result }: GenericResultProps) {
  const Icon = COLLECTION_ICONS[result.doc.relationTo] || IconEye

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        {result.description && (
          <span className="text-xs text-muted-foreground truncate">
            {result.description.slice(0, 80)}
          </span>
        )}
      </div>
    </div>
  )
}
