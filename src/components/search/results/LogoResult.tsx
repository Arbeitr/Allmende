'use client'

import { IconPhoto } from '@tabler/icons-react'
import type { SearchResult, LogoMetadata } from '@/lib/search-types'
import { parseMetadata } from '@/lib/search-types'

interface LogoResultProps {
  result: SearchResult
}

export function LogoResult({ result }: LogoResultProps) {
  const metadata = parseMetadata<LogoMetadata>(result.metadata)

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      {metadata?.thumbnailUrl ? (
        <img
          src={metadata.thumbnailUrl}
          alt=""
          className="h-9 w-9 rounded-md object-contain shrink-0 border border-border bg-muted"
        />
      ) : (
        <IconPhoto className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        <div className="flex items-center gap-2">
          {metadata?.variant && (
            <span className="text-xs text-muted-foreground capitalize">
              {metadata.variant.replace('-', ' ')}
            </span>
          )}
          {metadata?.format && (
            <span className="text-xs text-muted-foreground capitalize">
              · {metadata.format.replace('-', ' ')}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}
