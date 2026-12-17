'use client'

import { IconCopy, IconCheck, IconPlus, IconMinus } from '@tabler/icons-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'
import { Heading } from '@/components/ui/heading'
import type { ColorPalette } from '@/payload-types'

interface ColorPaletteDisplayProps {
  palettes: ColorPalette[]
  headingLevel?: number
}

export function ColorPaletteDisplay({ palettes, headingLevel = 2 }: ColorPaletteDisplayProps) {
  return (
    <div className="space-y-8">
      {palettes.map((palette) => (
        <div key={palette.id}>
          <div className="mb-3">
            <Heading level={headingLevel} className="font-medium">
              {palette.name}
            </Heading>
            {palette.description && (
              <p className="text-sm text-muted-foreground">{palette.description}</p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {palette.colors?.map((color, index) => (
              <ColorSwatch key={index} color={color} />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function ColorSwatch({ color }: { color: NonNullable<ColorPalette['colors']>[number] }) {
  const t = useTranslations('brand.colorSwatch')
  const [copiedField, setCopiedField] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)

  const copyToClipboard = async (field: string, value: string) => {
    await navigator.clipboard.writeText(value)
    setCopiedField(field)
    setTimeout(() => setCopiedField(null), 2000)
  }

  const hasExtra = !!(
    color.rgb ||
    color.cmyk ||
    color.pantone ||
    color.contrastColor ||
    color.colorRatio ||
    color.shade
  )

  const extraFields: { key: string; label: string; value: string }[] = []
  if (color.rgb) extraFields.push({ key: 'rgb', label: t('labels.rgb'), value: color.rgb })
  if (color.shade) extraFields.push({ key: 'shade', label: t('labels.shade'), value: color.shade })
  if (color.cmyk) extraFields.push({ key: 'cmyk', label: t('labels.cmyk'), value: color.cmyk })
  if (color.pantone)
    extraFields.push({ key: 'pantone', label: t('labels.pantone'), value: color.pantone })
  if (color.contrastColor)
    extraFields.push({
      key: 'contrastColor',
      label: t('labels.contrastColor'),
      value: color.contrastColor,
    })
  if (color.colorRatio != null)
    extraFields.push({
      key: 'colorRatio',
      label: t('labels.colorRatio'),
      value: `${color.colorRatio}%`,
    })

  return (
    <div
      id={color.id ? `color-${color.id}` : undefined}
      className="group scroll-mt-20 overflow-hidden rounded-lg border target:ring-2 target:ring-ring"
    >
      <div className="h-24 w-full" style={{ backgroundColor: color.hex }} />
      <div className="p-3">
        <p className="font-medium">{color.name}</p>
        <button
          onClick={() => copyToClipboard('hex', color.hex)}
          className="mt-1 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {copiedField === 'hex' ? (
            <>
              <IconCheck className="h-3 w-3 text-green-500" />
              {t('copied')}
            </>
          ) : (
            <>
              <IconCopy className="h-3 w-3" />
              {color.hex}
            </>
          )}
        </button>
        {color.usage && <p className="mt-1 text-xs text-muted-foreground">{color.usage}</p>}
        {expanded && (
          <div className="mt-1 space-y-0.5">
            {extraFields.map(({ key, label, value }) => (
              <button
                key={key}
                onClick={() => copyToClipboard(key, value)}
                className="flex w-full items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                {copiedField === key ? (
                  <>
                    <IconCheck className="h-3 w-3 shrink-0 text-green-500" />
                    {t('copied')}
                  </>
                ) : (
                  <>
                    <IconCopy className="h-3 w-3 shrink-0" />
                    <span className="font-medium">{label}:</span>&nbsp;{value}
                  </>
                )}
              </button>
            ))}
          </div>
        )}
        {hasExtra && (
          <div className="mt-2 flex justify-end">
            <button
              onClick={() => setExpanded((v) => !v)}
              className="flex items-center gap-1 rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
              aria-label={expanded ? t('showLess') : t('showMore')}
            >
              {expanded ? (
                <>
                  <IconMinus className="h-3 w-3" />
                  {t('less')}
                </>
              ) : (
                <>
                  <IconPlus className="h-3 w-3" />
                  {t('more')}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
