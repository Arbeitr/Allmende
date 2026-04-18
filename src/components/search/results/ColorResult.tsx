'use client'

import { useCallback } from 'react'
import { IconPalette, IconCopy, IconCheck } from '@tabler/icons-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useTranslations } from 'next-intl'
import type { SearchResult, ColorMetadata } from '@/lib/search-types'
import { parseMetadata, getMatchingColors } from '@/lib/search-types'

interface ColorResultProps {
  result: SearchResult
  query: string
}

export function ColorResult({ result, query }: ColorResultProps) {
  const t = useTranslations('search')
  const metadata = parseMetadata<ColorMetadata>(result.metadata)
  const matchingColors = getMatchingColors(metadata, query)

  // Show at most 5 swatches inline
  const displayColors = matchingColors.slice(0, 5)
  const moreCount = matchingColors.length - displayColors.length

  return (
    <div className="flex items-center gap-3 w-full min-w-0">
      <IconPalette className="h-4 w-4 shrink-0 text-muted-foreground" />
      <div className="flex flex-col gap-1 min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">{result.title}</span>
          {metadata?.type && (
            <span className="text-xs text-muted-foreground capitalize">{metadata.type}</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {displayColors.map((color, i) => (
            <ColorSwatch key={i} color={color} t={t} />
          ))}
          {moreCount > 0 && <span className="text-xs text-muted-foreground">+{moreCount}</span>}
        </div>
      </div>
    </div>
  )
}

function ColorSwatch({
  color,
  t,
}: {
  color: ColorMetadata['colors'][number]
  t: ReturnType<typeof useTranslations>
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(
    (e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation()
      if (!color.hex) return
      navigator.clipboard.writeText(color.hex)
      setCopied(true)
      toast.success(t('copiedColor', { color: color.hex }))
      setTimeout(() => setCopied(false), 2000)
    },
    [color.hex, t],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        handleCopy(e)
      }
    },
    [handleCopy],
  )

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleCopy}
      onKeyDown={handleKeyDown}
      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs hover:bg-accent transition-colors group cursor-pointer"
      title={`${color.name || ''} ${color.hex || ''}`}
    >
      <span
        className="h-3 w-3 rounded-sm border border-border shrink-0"
        style={{ backgroundColor: color.hex || '#ccc' }}
      />
      <span className="text-muted-foreground font-mono">{color.hex}</span>
      {copied ? (
        <IconCheck className="h-3 w-3 text-green-500" />
      ) : (
        <IconCopy className="h-3 w-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      )}
    </div>
  )
}
