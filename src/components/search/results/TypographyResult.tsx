'use client'

import { IconTypography } from '@tabler/icons-react'
import type { SearchResult, TypographyMetadata } from '@/lib/search-types'
import { parseMetadata } from '@/lib/search-types'

interface TypographyResultProps {
  result: SearchResult
}

export function TypographyResult({ result }: TypographyResultProps) {
  const metadata = parseMetadata<TypographyMetadata>(result.metadata)

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      <IconTypography className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        <div className="flex items-center gap-2">
          {metadata?.fontFamily && (
            <span className="text-xs text-muted-foreground">{metadata.fontFamily}</span>
          )}
          {metadata?.category && (
            <span className="text-xs text-muted-foreground capitalize">· {metadata.category}</span>
          )}
          {metadata?.weights && metadata.weights.length > 0 && (
            <span className="text-xs text-muted-foreground">· {metadata.weights.join(', ')}</span>
          )}
        </div>
      </div>
    </div>
  )
}
