'use client'

import { IconTemplate } from '@tabler/icons-react'
import type { SearchResult, TemplateMetadata } from '@/lib/search-types'
import { parseMetadata } from '@/lib/search-types'

interface TemplateResultProps {
  result: SearchResult
}

export function TemplateResult({ result }: TemplateResultProps) {
  const metadata = parseMetadata<TemplateMetadata>(result.metadata)

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      {metadata?.thumbnailUrl ? (
        <img
          src={metadata.thumbnailUrl}
          alt=""
          className="h-9 w-9 rounded-md object-cover shrink-0 border border-border"
        />
      ) : (
        <IconTemplate className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        <div className="flex items-center gap-2">
          {metadata?.category && (
            <span className="text-xs text-muted-foreground capitalize">
              {metadata.category.replace('-', ' ')}
            </span>
          )}
          {metadata?.subcategory && (
            <span className="text-xs text-muted-foreground">· {metadata.subcategory}</span>
          )}
        </div>
      </div>
      {metadata?.status && metadata.status !== 'published' && (
        <span className="text-xs text-muted-foreground capitalize shrink-0">{metadata.status}</span>
      )}
    </div>
  )
}
