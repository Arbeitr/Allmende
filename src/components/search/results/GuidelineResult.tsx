'use client'

import { IconBook2 } from '@tabler/icons-react'
import type { SearchResult, GuidelineMetadata } from '@/lib/search-types'
import { parseMetadata } from '@/lib/search-types'

interface GuidelineResultProps {
  result: SearchResult
}

export function GuidelineResult({ result }: GuidelineResultProps) {
  const metadata = parseMetadata<GuidelineMetadata>(result.metadata)

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      <IconBook2 className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        {metadata?.category && (
          <span className="text-xs text-muted-foreground capitalize">
            {metadata.category.replace('-', ' ')}
          </span>
        )}
      </div>
    </div>
  )
}
