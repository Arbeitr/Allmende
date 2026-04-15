'use client'

import { useState, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  IconDeviceDesktop,
  IconArrowLeft,
  IconDeviceFloppy,
  IconRocket,
  IconLoader2,
} from '@tabler/icons-react'
import { useIsDesktop } from '@/lib/hooks/useMediaQuery'
import { Button } from '@/components/ui/button'
import { BuilderCanvas } from './BuilderCanvas'
import { BuilderToolbar } from './BuilderToolbar'
import { LayersPanel } from './LayersPanel'
import { ComponentsPanel } from './ComponentsPanel'
import { PropertiesPanel } from './PropertiesPanel'
import { ElementConfigPanel } from './ElementConfigPanel'
import { StatusBar } from './StatusBar'
import { BuilderProvider, useBuilder } from './BuilderContext'
import type { Template, Brand, ColorPalette, TypographySpec, LogoSet } from '@/payload-types'

interface TemplateBuilderClientProps {
  template: Template
  brand: Brand | null
  brands: Brand[]
  colorPalettes: ColorPalette[]
  typographySpecs: TypographySpec[]
  logoSets: LogoSet[]
}

function DesktopRequiredMessage() {
  const t = useTranslations('templateBuilder')

  return (
    <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center p-4">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-muted">
          <IconDeviceDesktop className="h-8 w-8 text-muted-foreground" />
        </div>
        <h1 className="mb-2 text-2xl font-bold">{t('desktopRequired')}</h1>
        <p className="mb-6 text-muted-foreground">{t('desktopRequiredDescription')}</p>
        <Link
          href="/template-builder"
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <IconArrowLeft className="h-4 w-4" />
          {t('backToTemplates')}
        </Link>
      </div>
    </div>
  )
}

interface BuilderHeaderProps {
  template: Template
  brand: Brand | null
  brands: Brand[]
}

function BuilderHeader({ template, brand, brands }: BuilderHeaderProps) {
  const t = useTranslations('templateBuilder.builder')
  const router = useRouter()
  const { hasUnsavedChanges, isSaving, save, publish } = useBuilder()
  const [isPublishing, setIsPublishing] = useState(false)

  const handleSave = async () => {
    await save()
  }

  const handlePublish = async () => {
    setIsPublishing(true)
    try {
      await publish()
      router.refresh()
    } finally {
      setIsPublishing(false)
    }
  }

  return (
    <div className="flex h-12 items-center justify-between border-b bg-background px-4">
      <div className="flex items-center gap-4">
        <Link
          href="/template-builder"
          className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <IconArrowLeft className="h-4 w-4" />
          {t('backToTemplates')}
        </Link>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-2">
          <span className="font-medium">{template.name}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${
              template.status === 'published'
                ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
            }`}
          >
            {template.status}
          </span>
          {brand && (
            <>
              <div className="h-4 w-px bg-border" />
              <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                {brand.logo?.primary && typeof brand.logo.primary === 'object' && brand.logo.primary.url && (
                  <img
                    src={brand.logo.primary.url}
                    alt=""
                    className="h-4 w-4 rounded object-contain"
                  />
                )}
                {brand.name}
              </span>
            </>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={handleSave} disabled={isSaving}>
          {isSaving ? (
            <>
              <IconLoader2 className="h-4 w-4 animate-spin" />
              {t('saving')}
            </>
          ) : (
            <>
              <IconDeviceFloppy className="h-4 w-4" />
              {t('saveDraft')}
            </>
          )}
        </Button>
        <Button size="sm" onClick={handlePublish} disabled={isPublishing || isSaving}>
          {isPublishing ? (
            <>
              <IconLoader2 className="h-4 w-4 animate-spin" />
              {t('publishing')}
            </>
          ) : (
            <>
              <IconRocket className="h-4 w-4" />
              {t('publish')}
            </>
          )}
        </Button>
      </div>
    </div>
  )
}

function BuilderLayout({
  template,
  brand,
  brands,
  colorPalettes,
  typographySpecs,
  logoSets,
}: TemplateBuilderClientProps) {
  const t = useTranslations('templateBuilder.builder.properties')
  const { selectedObjectId, builderMode } = useBuilder()
  const [leftTab, setLeftTab] = useState<'layers' | 'components'>('layers')

  const brandId =
    template.brand && typeof template.brand === 'object'
      ? template.brand.id
      : template.brand

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden">
      <BuilderHeader template={template} brand={brand} brands={brands} />

      <div className="flex min-h-0 flex-1">
        {/* Left Panel - Layers / Components */}
        <div className="w-64 flex-shrink-0 border-r bg-background flex flex-col">
          <div className="flex border-b">
            <button
              onClick={() => setLeftTab('layers')}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                leftTab === 'layers'
                  ? 'border-b-2 border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('layers')}
            </button>
            <button
              onClick={() => setLeftTab('components')}
              className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
                leftTab === 'components'
                  ? 'border-b-2 border-primary text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t('components')}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            {leftTab === 'layers' ? (
              <LayersPanel />
            ) : (
              <ComponentsPanel brandId={brandId ?? undefined} />
            )}
          </div>
        </div>

        {/* Center - Canvas */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex-shrink-0 flex items-center justify-center border-b bg-background p-2">
            <BuilderToolbar
              logoSets={logoSets}
              colorPalettes={colorPalettes}
              typographySpecs={typographySpecs}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-hidden bg-muted/30">
            <BuilderCanvas
              template={template}
              colorPalettes={colorPalettes}
              typographySpecs={typographySpecs}
            />
          </div>
          <div className="flex-shrink-0">
            <StatusBar template={template} />
          </div>
        </div>

        {/* Right Panel - Properties & Config */}
        <div className="w-80 flex-shrink-0 border-l bg-background overflow-y-auto">
          <div className="flex flex-col">
            {builderMode === 'configure' && selectedObjectId ? (
              <ElementConfigPanel />
            ) : (
              <>
                <PropertiesPanel
                  colorPalettes={colorPalettes}
                  typographySpecs={typographySpecs}
                />
                {selectedObjectId && (
                  <div className="border-t">
                    <ElementConfigPanel />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export function TemplateBuilderClient(props: TemplateBuilderClientProps) {
  const isDesktop = useIsDesktop()

  if (!isDesktop) {
    return <DesktopRequiredMessage />
  }

  return (
    <BuilderProvider template={props.template} colorPalettes={props.colorPalettes} typographySpecs={props.typographySpecs}>
      <BuilderLayout {...props} />
    </BuilderProvider>
  )
}
