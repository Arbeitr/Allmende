'use client'

import { useState, useMemo, useCallback } from 'react'
import type { Canvas as FabricCanvas } from 'fabric'
import { IconDownload, IconPhoto, IconFileTypeSvg, IconFileTypePdf } from '@tabler/icons-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Input } from '@/components/ui/input'

export type ExportFormat = 'png' | 'jpeg' | 'svg' | 'pdf'

export interface ExportPreset {
  label: string
  dpi: number
  description: string
}

const PRESETS: ExportPreset[] = [
  { label: 'Web (72 DPI)', dpi: 72, description: 'Optimized for screens' },
  { label: 'Print (300 DPI)', dpi: 300, description: 'Standard print quality' },
  { label: 'HD (600 DPI)', dpi: 600, description: 'High-resolution print' },
]

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  canvas: FabricCanvas | null
  fileName: string
  templateDpi?: number | null
  canvasWidth: number
  canvasHeight: number
}

export function ExportDialog({
  open,
  onOpenChange,
  canvas,
  fileName,
  templateDpi,
  canvasWidth,
  canvasHeight,
}: ExportDialogProps) {
  const [format, setFormat] = useState<ExportFormat>('png')
  const [preset, setPreset] = useState<string>(templateDpi && templateDpi >= 300 ? 'print' : 'web')
  const [customDpi, setCustomDpi] = useState(templateDpi || 72)
  const [jpegQuality, setJpegQuality] = useState(92)
  const [exporting, setExporting] = useState(false)

  const activeDpi = useMemo(() => {
    if (preset === 'web') return 72
    if (preset === 'print') return 300
    if (preset === 'hd') return 600
    return customDpi
  }, [preset, customDpi])

  const multiplier = activeDpi / 72

  const outputWidth = Math.round(canvasWidth * multiplier)
  const outputHeight = Math.round(canvasHeight * multiplier)

  // Warn when raster pixel count exceeds ~50MP — risk of OOM / browser crash
  const OOM_PIXEL_THRESHOLD = 50_000_000
  const isOomRisk = format !== 'svg' && outputWidth * outputHeight > OOM_PIXEL_THRESHOLD

  const estimatedSize = useMemo(() => {
    // Rough estimate: PNG ~4 bytes/pixel, JPEG ~1 byte/pixel at 92% quality, SVG varies
    const pixels = outputWidth * outputHeight
    if (format === 'jpeg') {
      const qualityFactor = jpegQuality / 100
      return pixels * qualityFactor * 1.2
    }
    if (format === 'png') return pixels * 4 * 0.5 // ~50% compression ratio
    if (format === 'svg') return canvasWidth * canvasHeight * 0.1 // very rough
    if (format === 'pdf') return pixels * 4 * 0.3 // compressed in PDF
    return 0
  }, [format, outputWidth, outputHeight, jpegQuality, canvasWidth, canvasHeight])

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const handleExport = useCallback(async () => {
    if (!canvas) return

    setExporting(true)
    try {
      if (format === 'svg') {
        exportSVG(canvas, fileName)
      } else if (format === 'pdf') {
        await exportPDF(canvas, fileName, multiplier, canvasWidth, canvasHeight)
      } else {
        exportRaster(canvas, fileName, format, multiplier, jpegQuality)
      }
      onOpenChange(false)
    } catch (error) {
      console.error('Export failed:', error)
    } finally {
      setExporting(false)
    }
  }, [canvas, format, fileName, multiplier, jpegQuality, canvasWidth, canvasHeight, onOpenChange])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>Choose format and quality settings for your export.</DialogDescription>
        </DialogHeader>

        {/* Format tabs */}
        <Tabs value={format} onValueChange={(v) => setFormat(v as ExportFormat)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="png" className="gap-1">
              <IconPhoto className="h-4 w-4" />
              PNG
            </TabsTrigger>
            <TabsTrigger value="jpeg" className="gap-1">
              <IconPhoto className="h-4 w-4" />
              JPG
            </TabsTrigger>
            <TabsTrigger value="svg" className="gap-1">
              <IconFileTypeSvg className="h-4 w-4" />
              SVG
            </TabsTrigger>
            <TabsTrigger value="pdf" className="gap-1">
              <IconFileTypePdf className="h-4 w-4" />
              PDF
            </TabsTrigger>
          </TabsList>

          {/* Raster settings (PNG/JPG) */}
          <TabsContent value="png" className="space-y-4">
            <DpiPresetSelector
              preset={preset}
              onPresetChange={setPreset}
              customDpi={customDpi}
              onCustomDpiChange={setCustomDpi}
            />
          </TabsContent>

          <TabsContent value="jpeg" className="space-y-4">
            <DpiPresetSelector
              preset={preset}
              onPresetChange={setPreset}
              customDpi={customDpi}
              onCustomDpiChange={setCustomDpi}
            />
            <div className="space-y-2">
              <Label>Quality: {jpegQuality}%</Label>
              <Slider
                value={[jpegQuality]}
                onValueChange={([v]) => setJpegQuality(v)}
                min={10}
                max={100}
                step={1}
              />
            </div>
          </TabsContent>

          <TabsContent value="svg" className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Vector format — resolution independent. Fonts will be embedded.
            </p>
          </TabsContent>

          <TabsContent value="pdf" className="space-y-4">
            <DpiPresetSelector
              preset={preset}
              onPresetChange={setPreset}
              customDpi={customDpi}
              onCustomDpiChange={setCustomDpi}
            />
          </TabsContent>
        </Tabs>

        {/* Output info */}
        <div className="rounded-md border bg-muted/50 p-3 text-sm">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Output size</span>
            <span>
              {format === 'svg'
                ? `${canvasWidth} × ${canvasHeight} (vector)`
                : `${outputWidth} × ${outputHeight} px`}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Estimated file size</span>
            <span>~{formatSize(estimatedSize)}</span>
          </div>
          {format !== 'svg' && (
            <div className="flex justify-between">
              <span className="text-muted-foreground">DPI</span>
              <span>{activeDpi}</span>
            </div>
          )}
        </div>

        <DialogFooter>
          {isOomRisk && (
            <p className="w-full text-xs text-amber-600 dark:text-amber-400 mb-2">
              ⚠️ The output is {outputWidth}×{outputHeight}px (
              {Math.round((outputWidth * outputHeight) / 1_000_000)}MP). Very large exports may
              crash your browser tab. Consider using a lower DPI.
            </p>
          )}
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleExport} disabled={exporting || !canvas}>
            <IconDownload className="mr-2 h-4 w-4" />
            {exporting ? 'Exporting…' : 'Export'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

// --- DPI Preset Selector sub-component ---

function DpiPresetSelector({
  preset,
  onPresetChange,
  customDpi,
  onCustomDpiChange,
}: {
  preset: string
  onPresetChange: (v: string) => void
  customDpi: number
  onCustomDpiChange: (v: number) => void
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>Resolution</Label>
        <Select value={preset} onValueChange={onPresetChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PRESETS.map((p) => (
              <SelectItem
                key={p.label}
                value={
                  p.label === 'Web (72 DPI)'
                    ? 'web'
                    : p.label === 'Print (300 DPI)'
                      ? 'print'
                      : 'hd'
                }
              >
                {p.label} — {p.description}
              </SelectItem>
            ))}
            <SelectItem value="custom">Custom</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {preset === 'custom' && (
        <div className="space-y-2">
          <Label>Custom DPI</Label>
          <Input
            type="number"
            min={72}
            max={1200}
            value={customDpi}
            onChange={(e) => {
              const v = parseInt(e.target.value, 10)
              if (v >= 72 && v <= 1200) onCustomDpiChange(v)
            }}
          />
        </div>
      )}
    </div>
  )
}

// --- Export functions ---

// The canvas element is sized to the on-screen zoom; undo that so output matches template size
function zoomIndependentMultiplier(canvas: FabricCanvas, multiplier: number) {
  return multiplier / (canvas.getZoom() || 1)
}

function exportRaster(
  canvas: FabricCanvas,
  fileName: string,
  format: 'png' | 'jpeg',
  multiplier: number,
  jpegQuality: number,
) {
  const dataUrl = canvas.toDataURL({
    format,
    quality: format === 'jpeg' ? jpegQuality / 100 : 1,
    multiplier: zoomIndependentMultiplier(canvas, multiplier),
  })

  const ext = format === 'jpeg' ? 'jpg' : format
  downloadDataUrl(dataUrl, `${fileName}.${ext}`)
}

function exportSVG(canvas: FabricCanvas, fileName: string) {
  const svgString = canvas.toSVG()
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  downloadBlob(blob, `${fileName}.svg`)
}

async function exportPDF(
  canvas: FabricCanvas,
  fileName: string,
  multiplier: number,
  canvasWidth: number,
  canvasHeight: number,
) {
  const { default: jsPDF } = await import('jspdf')

  // Convert canvas dimensions from px to mm (1 inch = 25.4mm, 1 inch = 72px at 72dpi base)
  const widthMm = (canvasWidth / 72) * 25.4
  const heightMm = (canvasHeight / 72) * 25.4

  const orientation = canvasWidth >= canvasHeight ? 'landscape' : 'portrait'
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: [widthMm, heightMm],
  })

  const dataUrl = canvas.toDataURL({
    format: 'png',
    quality: 1,
    multiplier: zoomIndependentMultiplier(canvas, multiplier),
  })

  pdf.addImage(dataUrl, 'PNG', 0, 0, widthMm, heightMm)
  pdf.save(`${fileName}.pdf`)
}

function downloadDataUrl(dataUrl: string, filename: string) {
  const link = document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.download = filename
  link.href = url
  link.click()
  URL.revokeObjectURL(url)
}
