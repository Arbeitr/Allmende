'use client'

import { useTranslations } from 'next-intl'
import {
  IconMinus,
  IconPlus,
  IconDeviceFloppy,
  IconCheck,
  IconLoader2,
  IconGridDots,
  IconMagnet,
  IconEye,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { Separator } from '@/components/ui/separator'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useBuilder } from './BuilderContext'
import type { Template } from '@/payload-types'

interface StatusBarProps {
  template: Template
}

export function StatusBar({ template }: StatusBarProps) {
  const t = useTranslations('templateBuilder.builder.statusBar')
  const {
    zoom,
    setZoom,
    hasUnsavedChanges,
    isSaving,
    gridEnabled,
    setGridEnabled,
    gridSpacing,
    setGridSpacing,
    snapEnabled,
    setSnapEnabled,
    snapThreshold,
    setSnapThreshold,
    showConstraints,
    setShowConstraints,
    builderMode,
  } = useBuilder()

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

      {/* Snap and Grid controls */}
      <div className="flex items-center gap-3">
        {/* Smart Snap Toggle */}
        <Tooltip>
          <TooltipTrigger asChild>
            <div className="flex items-center gap-2">
              <Switch id="snap-toggle" checked={snapEnabled} onCheckedChange={setSnapEnabled} />
              <Label
                htmlFor="snap-toggle"
                className="cursor-pointer text-xs text-muted-foreground"
              >
                <span className="flex items-center gap-1.5">
                  <IconMagnet className="h-3.5 w-3.5" />
                  Snap
                </span>
              </Label>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <p>Smart snapping to objects and canvas</p>
            <p className="text-xs text-muted-foreground">Hold Shift to temporarily disable</p>
            <p className="text-xs text-muted-foreground">Hold Ctrl for grid-only mode</p>
          </TooltipContent>
        </Tooltip>

        {snapEnabled && (
          <>
            <Separator orientation="vertical" className="h-4" />
            <Select
              value={String(snapThreshold)}
              onValueChange={(v) => setSnapThreshold(Number(v))}
            >
              <SelectTrigger className="h-7 w-24 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="4">Precise (4px)</SelectItem>
                <SelectItem value="8">Normal (8px)</SelectItem>
                <SelectItem value="12">Loose (12px)</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}

        <Separator orientation="vertical" className="h-4" />

        {/* Grid Toggle */}
        <div className="flex items-center gap-2">
          <Switch id="grid-toggle" checked={gridEnabled} onCheckedChange={setGridEnabled} />
          <Label htmlFor="grid-toggle" className="cursor-pointer text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <IconGridDots className="h-3.5 w-3.5" />
              Grid
            </span>
          </Label>
        </div>

        {gridEnabled && (
          <>
            <Separator orientation="vertical" className="h-4" />
            <Select value={String(gridSpacing)} onValueChange={(v) => setGridSpacing(Number(v))}>
              <SelectTrigger className="h-7 w-16 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="8">8px</SelectItem>
                <SelectItem value="16">16px</SelectItem>
                <SelectItem value="24">24px</SelectItem>
                <SelectItem value="32">32px</SelectItem>
              </SelectContent>
            </Select>
          </>
        )}

        {builderMode === 'configure' && (
          <>
            <Separator orientation="vertical" className="h-4" />

            {/* Show Constraints Toggle */}
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-2">
                  <Switch
                    id="constraints-toggle"
                    checked={showConstraints}
                    onCheckedChange={setShowConstraints}
                  />
                  <Label
                    htmlFor="constraints-toggle"
                    className="cursor-pointer text-xs text-muted-foreground"
                  >
                    <span className="flex items-center gap-1.5">
                      <IconEye className="h-3.5 w-3.5" />
                      {t('constraints')}
                    </span>
                  </Label>
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <p>{t('constraintsTooltip')}</p>
              </TooltipContent>
            </Tooltip>
          </>
        )}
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
