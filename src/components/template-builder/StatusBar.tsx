'use client'

import { useTranslations } from 'next-intl'
import { IconMinus, IconPlus, IconDeviceFloppy, IconCheck, IconLoader2 } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Separator } from '@/components/ui/separator'
import { useBuilder } from './BuilderContext'
import type { Template } from '@/payload-types'

interface StatusBarProps {
  template: Template
}

export function StatusBar({ template }: StatusBarProps) {
  const t = useTranslations('templateBuilder.builder.statusBar')
  const { zoom, setZoom, hasUnsavedChanges, isSaving } = useBuilder()

  const width = template.format?.width || 800
  const height = template.format?.height || 600

  return (
    <div className="flex h-10 items-center justify-between border-t bg-muted/30 px-4 text-sm">
      {/* Left side - Canvas info */}
      <div className="flex items-center gap-4 text-muted-foreground">
        <span>
          {width} × {height} px
        </span>
        <Separator orientation="vertical" className="h-4" />
        <span>px</span>
      </div>

      {/* Center - Save status */}
      <div className="flex items-center gap-2">
        {isSaving ? (
          <>
            <IconLoader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            <span className="text-muted-foreground">{t('saving')}</span>
          </>
        ) : hasUnsavedChanges ? (
          <>
            <IconDeviceFloppy className="h-4 w-4 text-amber-500" />
            <span className="text-amber-500">{t('unsavedChanges')}</span>
          </>
        ) : (
          <>
            <IconCheck className="h-4 w-4 text-green-500" />
            <span className="text-green-500">{t('saved')}</span>
          </>
        )}
      </div>

      {/* Right side - Zoom controls */}
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => setZoom((z: number) => Math.max(10, z - 10))}
          disabled={zoom <= 10}
        >
          <IconMinus className="h-3.5 w-3.5" />
        </Button>

        <div className="flex w-32 items-center gap-2">
          <Slider
            value={[zoom]}
            onValueChange={([v]: number[]) => setZoom(v)}
            min={10}
            max={400}
            step={10}
            className="flex-1"
          />
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => setZoom((z: number) => Math.min(400, z + 10))}
          disabled={zoom >= 400}
        >
          <IconPlus className="h-3.5 w-3.5" />
        </Button>

        <span className="w-12 text-right tabular-nums">{zoom}%</span>
      </div>
    </div>
  )
}
