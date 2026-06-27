'use client'

import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import { IconX, IconEdit, IconInfoCircle } from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import type { Template, Media } from '@/payload-types'

interface TemplatePreviewProps {
  template: Template
}

export function TemplatePreview({ template }: TemplatePreviewProps) {
  const router = useRouter()
  const thumbnail = template.thumbnail as Media | null

  const formatLabel = template.format?.preset 
    ? template.format.preset.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Custom'

  const editableCount = template.editableElements?.length || 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      {/* Close button */}
      <button
        onClick={() => router.back()}
        className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white transition-colors hover:bg-white/20"
      >
        <IconX className="h-6 w-6" />
      </button>

      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg bg-background shadow-2xl md:flex-row">
        {/* Preview Image */}
        <div className="relative flex-1 bg-muted">
          {thumbnail?.url ? (
            <div className="relative h-full min-h-[300px]">
              <Image
                src={thumbnail.url}
                alt={template.name}
                fill
                className="object-contain"
              />
            </div>
          ) : (
            <div className="flex h-full min-h-[300px] items-center justify-center text-muted-foreground">
              <span>No preview available</span>
            </div>
          )}
        </div>

        {/* Template Info */}
        <div className="flex w-full flex-col p-6 md:w-80">
          <h2 className="text-xl font-bold">{template.name}</h2>
          
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary">
              {template.category?.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
            </span>
            {template.subcategory && (
              <span className="rounded bg-muted px-2 py-1 text-xs">
                {template.subcategory}
              </span>
            )}
          </div>

          {template.description && (
            <p className="mt-4 text-sm text-muted-foreground">
              {template.description}
            </p>
          )}

          <div className="mt-6 space-y-3 border-t pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Format</span>
              <span className="font-medium">{formatLabel}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Dimensions</span>
              <span className="font-medium">
                {template.format?.width} × {template.format?.height} px
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Editable Elements</span>
              <span className="font-medium">{editableCount}</span>
            </div>
          </div>

          {editableCount > 0 && (
            <div className="mt-4 rounded-lg bg-muted p-3">
              <div className="flex items-start gap-2">
                <IconInfoCircle className="mt-0.5 h-4 w-4 text-muted-foreground" />
                <p className="text-xs text-muted-foreground">
                  This template has {editableCount} customizable{' '}
                  {editableCount === 1 ? 'element' : 'elements'}. Click &ldquo;Customize&rdquo; to edit.
                </p>
              </div>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2 pt-6">
            <Button asChild size="lg">
              <Link href={`/templates/${template.id}/edit`}>
                <IconEdit className="mr-2 h-4 w-4" />
                Customize Template
              </Link>
            </Button>
            <Button variant="outline" onClick={() => router.back()}>
              Back to Library
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
