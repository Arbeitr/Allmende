'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { IconCheck, IconCopy } from '@tabler/icons-react'
import { toast } from 'sonner'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { colorKey, HEX_PATTERN, ID_PATTERN } from '@/lib/lexical/brandColor/shared'
import { useBrandColors } from './BrandColorsProvider'

interface BrandColorChipProps {
  paletteId: string | number
  colorId: string
}

export function BrandColorChip({ paletteId, colorId }: BrandColorChipProps) {
  const t = useTranslations('brand.brandColorChip')
  const { colors, brandSlug } = useBrandColors()
  const [copied, setCopied] = useState(false)

  const color = ID_PATTERN.test(colorId) ? colors[colorKey(paletteId, colorId)] : undefined

  if (!color || !HEX_PATTERN.test(color.hex)) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md border border-dashed px-1.5 py-0.5 align-baseline text-[0.85em] text-muted-foreground">
        <span className="size-3 shrink-0 rounded-sm border border-dashed" />
        {t('unknown')}
      </span>
    )
  }

  const copyHex = async () => {
    await navigator.clipboard.writeText(color.hex)
    setCopied(true)
    toast.success(t('copiedToast', { hex: color.hex }))
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-background px-1.5 py-0.5 align-baseline text-[0.85em] leading-tight transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-sm border border-border"
            style={{ backgroundColor: color.hex }}
          />
          <span className="font-medium">{color.name}</span>
          <span className="font-mono text-muted-foreground">{color.hex}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent>
        <div className="h-24 w-full" style={{ backgroundColor: color.hex }} />
        <div className="space-y-1 p-3 text-sm">
          <p className="font-medium">{color.name}</p>
          <button
            type="button"
            onClick={copyHex}
            aria-label={t('copyHex', { hex: color.hex })}
            className="flex items-center gap-1 font-mono text-muted-foreground transition-colors hover:text-foreground"
          >
            {copied ? (
              <>
                <IconCheck className="size-3 text-green-500" />
                {t('copied')}
              </>
            ) : (
              <>
                <IconCopy className="size-3" />
                {color.hex}
              </>
            )}
          </button>
          {color.paletteName && (
            <p className="text-xs text-muted-foreground">
              {t('palette')}: {color.paletteName}
            </p>
          )}
          {brandSlug && (
            <Link
              href={`/brand/${encodeURIComponent(brandSlug)}/colors#color-${colorId}`}
              className="inline-block pt-1 text-xs underline underline-offset-2 hover:text-foreground"
            >
              {t('viewGuideline')}
            </Link>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
