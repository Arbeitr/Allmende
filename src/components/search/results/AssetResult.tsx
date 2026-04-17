'use client'

import { IconDownload } from '@tabler/icons-react'
import type { SearchResult, AssetMetadata } from '@/lib/search-types'
import { parseMetadata } from '@/lib/search-types'

interface AssetResultProps {
  result: SearchResult
}

export function AssetResult({ result }: AssetResultProps) {
  const metadata = parseMetadata<AssetMetadata>(result.metadata)

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      {metadata?.previewUrl ? (
        <img
          src={metadata.previewUrl}
          alt=""
          className="h-9 w-9 rounded-md object-cover shrink-0 border border-border"
        />
      ) : (
        <IconDownload className="h-4 w-4 shrink-0 text-muted-foreground" />
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <span className="text-sm font-medium truncate">{result.title}</span>
        {metadata?.type && (
          <span className="text-xs text-muted-foreground capitalize">
            {metadata.type.replace('-', ' ')}
          </span>
        )}
      </div>
    </div>
  )
}
