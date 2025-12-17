'use client'

import { IconCopy, IconCheck } from '@tabler/icons-react'
import { useState } from 'react'
import type { ColorPalette } from '@/payload-types'

interface ColorPaletteDisplayProps {
  palettes: ColorPalette[]
}

export function ColorPaletteDisplay({ palettes }: ColorPaletteDisplayProps) {
  return (
    <div className="space-y-8">
      {palettes.map((palette) => (
        <div key={palette.id}>
          <div className="mb-3">
            <h3 className="font-medium">{palette.name}</h3>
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
  const [copied, setCopied] = useState(false)

  const copyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="group overflow-hidden rounded-lg border">
      <div
        className="h-24 w-full"
        style={{ backgroundColor: color.hex }}
      />
      <div className="p-3">
        <p className="font-medium">{color.name}</p>
        <button
          onClick={() => copyToClipboard(color.hex)}
          className="mt-1 flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          {copied ? (
            <>
              <IconCheck className="h-3 w-3 text-green-500" />
              Copied!
            </>
          ) : (
            <>
              <IconCopy className="h-3 w-3" />
              {color.hex}
            </>
          )}
        </button>
        {color.rgb && (
          <p className="mt-1 text-xs text-muted-foreground">{color.rgb}</p>
        )}
        {color.usage && (
          <p className="mt-2 text-xs text-muted-foreground">{color.usage}</p>
        )}
      </div>
    </div>
  )
}
