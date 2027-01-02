'use client'

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  IconFileDescription,
  IconRuler2,
  IconPalette,
  IconChecklist,
  IconX,
  IconPhoto,
} from '@tabler/icons-react'
import { Stepper, StepperItem, StepperContent, StepperNavigation } from '@/components/ui/stepper'
import { Button } from '@/components/ui/button'

// Simplified Brand type for wizard (only what we need)
interface BrandOption {
  id: string
  name: string
  slug: string
}

// Format presets with dimensions
const FORMAT_PRESETS = {
  'instagram-post': { width: 1080, height: 1080, dpi: 72 },
  'instagram-story': { width: 1080, height: 1920, dpi: 72 },
  'facebook-post': { width: 1200, height: 630, dpi: 72 },
  'linkedin-post': { width: 1200, height: 627, dpi: 72 },
  'linkedin-banner': { width: 1584, height: 396, dpi: 72 },
  'twitter-post': { width: 1200, height: 675, dpi: 72 },
  'youtube-thumbnail': { width: 1280, height: 720, dpi: 72 },
  'a4-portrait': { width: 2480, height: 3508, dpi: 300 },
  'a4-landscape': { width: 3508, height: 2480, dpi: 300 },
  'us-letter': { width: 2550, height: 3300, dpi: 300 },
  'business-card': { width: 1050, height: 600, dpi: 300 },
  custom: { width: 800, height: 600, dpi: 72 },
} as const

type PresetKey = keyof typeof FORMAT_PRESETS

interface WizardState {
  // Step 1 - Basics
  name: string
  description: string
  category: string
  formatType: string
  tags: string[]
  // Step 2 - Format
  preset: PresetKey
  width: number
  height: number
  dpi: number
  // Step 3 - Brand
  brandId: string
}

const INITIAL_STATE: WizardState = {
  name: '',
  description: '',
  category: '',
  formatType: '',
  tags: [],
  preset: 'instagram-post',
  width: 1080,
  height: 1080,
  dpi: 72,
  brandId: '',
}

const LOCAL_STORAGE_KEY = 'template-wizard-draft'

// brandId alone isn't user input: it is preselected when only one brand exists
function hasNamedDraft(): boolean {
  const saved = localStorage.getItem(LOCAL_STORAGE_KEY)
  if (!saved) return false
  try {
    return Boolean(JSON.parse(saved).name)
  } catch {
    return false
  }
}

const subscribeNever = () => () => {}

const CATEGORY_OPTIONS = [
  { value: 'social-media', label: 'Social Media' },
  { value: 'print', label: 'Print' },
  { value: 'presentation', label: 'Presentation' },
  { value: 'email', label: 'Email' },
  { value: 'web-banner', label: 'Web Banner' },
  { value: 'document', label: 'Document' },
  { value: 'signage', label: 'Signage' },
  { value: 'other', label: 'Other' },
]

interface TemplateWizardProps {
  brands: BrandOption[]
}

export function TemplateWizard({ brands }: TemplateWizardProps) {
  const t = useTranslations('templateBuilder.wizard')
  const router = useRouter()
  const [activeStep, setActiveStep] = useState(0)
  const [state, setState] = useState<WizardState>(() => ({
    ...INITIAL_STATE,
    brandId: brands.length === 1 ? String(brands[0].id) : '',
  }))
  const [nameTouched, setNameTouched] = useState(false)
  const [tagInput, setTagInput] = useState('')
  const [isCreating, setIsCreating] = useState(false)
  const [draftStatus, setDraftStatus] = useState<'checking' | 'prompt' | 'ready'>('checking')
  const [loadedAssets, setLoadedAssets] = useState<{
    brandId: string
    assets: { colorPalettes: number; typographySpecs: number; logoSets: number }
  } | null>(null)
  const brandAssets = loadedAssets?.brandId === state.brandId ? loadedAssets.assets : null

  // Look for a stored draft once localStorage is readable, i.e. after hydration
  const isHydrated = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  )
  if (isHydrated && draftStatus === 'checking') {
    setDraftStatus(hasNamedDraft() ? 'prompt' : 'ready')
  }

  // Auto-save to localStorage, but never over a draft the user has not decided on yet
  useEffect(() => {
    if (draftStatus !== 'ready') return
    const timeoutId = setTimeout(() => {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state))
    }, 500)
    return () => clearTimeout(timeoutId)
  }, [state, draftStatus])

  // Fetch brand assets when brand is selected
  useEffect(() => {
    const brandId = state.brandId
    if (!brandId) return

    async function fetchBrandAssets() {
      try {
        const response = await fetch(`/api/brands/${brandId}/assets`)
        if (response.ok) {
          const assets = await response.json()
          setLoadedAssets({ brandId, assets })
        }
      } catch {
        console.error('Failed to fetch brand assets')
      }
    }

    fetchBrandAssets()
  }, [state.brandId])

  const handleResumeDraft = () => {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved)
        setState(parsed)
      } catch {
        // Invalid JSON
      }
    }
    setDraftStatus('ready')
  }

  const handleDiscardDraft = () => {
    localStorage.removeItem(LOCAL_STORAGE_KEY)
    setDraftStatus('ready')
  }

  const handlePresetChange = (preset: PresetKey) => {
    const dims = FORMAT_PRESETS[preset]
    setState((prev) => ({
      ...prev,
      preset,
      width: dims.width,
      height: dims.height,
      dpi: dims.dpi,
    }))
  }

  const handleAddTag = () => {
    if (tagInput.trim() && !state.tags.includes(tagInput.trim())) {
      setState((prev) => ({
        ...prev,
        tags: [...prev.tags, tagInput.trim()],
      }))
      setTagInput('')
    }
  }

  const handleRemoveTag = (tag: string) => {
    setState((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }))
  }

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 0:
        return state.name.trim().length > 0
      case 1:
        return state.width > 0 && state.height > 0
      case 2:
        return state.brandId.length > 0
      case 3:
        return true
      default:
        return false
    }
  }

  const handleCreate = async () => {
    setIsCreating(true)
    try {
      const response = await fetch('/api/v1/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: state.name,
          description: state.description,
          category: state.category || 'other',
          formatType: state.formatType,
          tags: state.tags.map((tag) => ({ tag })),
          format: {
            width: state.width,
            height: state.height,
            preset: state.preset,
            dpi: state.dpi,
          },
          brandId: state.brandId ? Number(state.brandId) : null,
          status: 'draft',
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to create template')
      }

      const template = await response.json()

      // Clear draft from localStorage
      localStorage.removeItem(LOCAL_STORAGE_KEY)

      // Redirect to builder
      router.push(`/template-builder/${template.id}`)
    } catch (error) {
      console.error('Failed to create template:', error)
      setIsCreating(false)
    }
  }

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
  const aspectRatio = useCallback(() => {
    const divisor = gcd(state.width, state.height)
    return `${state.width / divisor}:${state.height / divisor}`
  }, [state.width, state.height])

  // Draft prompt dialog
  if (draftStatus === 'prompt') {
    return (
      <div className="rounded-lg border bg-card p-6">
        <h2 className="mb-2 text-lg font-semibold">{t('continueDraft')}</h2>
        <p className="mb-6 text-muted-foreground">{t('continueDraftDescription')}</p>
        <div className="flex gap-3">
          <Button onClick={handleResumeDraft}>{t('resume')}</Button>
          <Button variant="outline" onClick={handleDiscardDraft}>
            {t('discard')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-lg border bg-card p-6">
      <Stepper activeStep={activeStep} onStepChange={setActiveStep}>
        <StepperItem
          label={t('step1')}
          description={t('step1Description')}
          icon={<IconFileDescription className="h-5 w-5" />}
        />
        <StepperItem
          label={t('step2')}
          description={t('step2Description')}
          icon={<IconRuler2 className="h-5 w-5" />}
        />
        <StepperItem
          label={t('step3')}
          description={t('step3Description')}
          icon={<IconPalette className="h-5 w-5" />}
        />
        <StepperItem
          label={t('step4')}
          description={t('step4Description')}
          icon={<IconChecklist className="h-5 w-5" />}
        />

        {/* Step 1 - Basics */}
        <StepperContent step={0}>
          <div className="space-y-6">
            <div>
              <label htmlFor="template-name" className="mb-2 block text-sm font-medium">
                {t('name')} <span className="text-destructive">*</span>
              </label>
              <input
                id="template-name"
                type="text"
                value={state.name}
                onChange={(e) => setState((prev) => ({ ...prev, name: e.target.value }))}
                onBlur={() => setNameTouched(true)}
                aria-invalid={nameTouched && state.name.trim().length === 0}
                placeholder={t('namePlaceholder')}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
              {nameTouched && state.name.trim().length === 0 && activeStep === 0 && (
                <p className="mt-1 text-sm text-destructive">{t('nameRequired')}</p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">{t('description')}</label>
              <textarea
                value={state.description}
                onChange={(e) => setState((prev) => ({ ...prev, description: e.target.value }))}
                placeholder={t('descriptionPlaceholder')}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium">{t('category')}</label>
                <select
                  value={state.category}
                  onChange={(e) => setState((prev) => ({ ...prev, category: e.target.value }))}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                >
                  <option value="">{t('selectCategory')}</option>
                  {CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">{t('formatType')}</label>
                <input
                  type="text"
                  value={state.formatType}
                  onChange={(e) => setState((prev) => ({ ...prev, formatType: e.target.value }))}
                  placeholder={t('formatTypePlaceholder')}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium">{t('tags')}</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      handleAddTag()
                    }
                  }}
                  placeholder={t('tagsPlaceholder')}
                  className="h-10 flex-1 rounded-md border border-input bg-background px-3 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                />
                <Button type="button" variant="outline" onClick={handleAddTag}>
                  {t('addTag')}
                </Button>
              </div>
              {state.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {state.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="ml-1 rounded-full p-0.5 hover:bg-muted"
                      >
                        <IconX className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </StepperContent>

        {/* Step 2 - Format */}
        <StepperContent step={1}>
          <div className="space-y-6">
            <div>
              <label className="mb-3 block text-sm font-medium">{t('preset')}</label>
              <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {(Object.keys(FORMAT_PRESETS) as PresetKey[]).map((preset) => {
                  const dims = FORMAT_PRESETS[preset]
                  const isSelected = state.preset === preset
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePresetChange(preset)}
                      className={`relative flex flex-col items-center rounded-lg border p-4 transition-all hover:border-primary ${
                        isSelected ? 'border-primary bg-primary/5 ring-2 ring-primary' : ''
                      }`}
                    >
                      <div
                        className="mb-2 rounded border bg-muted"
                        style={{
                          width: Math.min(60, dims.width / 20),
                          height: Math.min(80, dims.height / 20),
                        }}
                      />
                      <span className="text-sm font-medium">{t(`presets.${preset}`)}</span>
                      <span className="text-xs text-muted-foreground">
                        {dims.width} × {dims.height}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {state.preset === 'custom' && (
              <div className="rounded-lg border bg-muted/30 p-4">
                <h4 className="mb-4 font-medium">{t('customDimensions')}</h4>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-2 block text-sm font-medium">{t('width')}</label>
                    <input
                      type="number"
                      value={state.width}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, width: parseInt(e.target.value) || 0 }))
                      }
                      min={1}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">{t('height')}</label>
                    <input
                      type="number"
                      value={state.height}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, height: parseInt(e.target.value) || 0 }))
                      }
                      min={1}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">{t('dpi')}</label>
                    <input
                      type="number"
                      value={state.dpi}
                      onChange={(e) =>
                        setState((prev) => ({ ...prev, dpi: parseInt(e.target.value) || 72 }))
                      }
                      min={1}
                      className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Preview */}
            <div className="flex items-center gap-6 rounded-lg border bg-muted/30 p-4">
              <div
                className="flex items-center justify-center rounded border bg-white shadow-sm"
                style={{
                  width: Math.min(150, state.width / 10),
                  height: Math.min(200, state.height / 10),
                }}
              >
                <IconPhoto className="h-8 w-8 text-muted-foreground/30" />
              </div>
              <div>
                <p className="font-medium">
                  {state.width} × {state.height} px
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('aspectRatio')}: {aspectRatio()}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t('dpi')}: {state.dpi}
                </p>
              </div>
            </div>
          </div>
        </StepperContent>

        {/* Step 3 - Brand */}
        <StepperContent step={2}>
          <div className="space-y-6">
            <div>
              <label className="mb-2 block text-sm font-medium">
                {t('selectBrand')} <span className="text-destructive">*</span>
              </label>
              <select
                value={state.brandId}
                onChange={(e) => setState((prev) => ({ ...prev, brandId: e.target.value }))}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              >
                <option value="">{t('selectBrandPlaceholder')}</option>
                {brands.map((brand) => (
                  <option key={brand.id} value={String(brand.id)}>
                    {brand.name}
                  </option>
                ))}
              </select>
              {!state.brandId && (
                <p className="mt-1 text-sm text-muted-foreground">{t('brandRequired')}</p>
              )}
            </div>

            {brandAssets && (
              <div className="rounded-lg border bg-muted/30 p-4">
                <h4 className="mb-4 font-medium">{t('brandAssets')}</h4>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-lg border bg-background p-4 text-center">
                    <div className="text-2xl font-bold">{brandAssets.colorPalettes}</div>
                    <div className="text-sm text-muted-foreground">{t('colorPalettes')}</div>
                  </div>
                  <div className="rounded-lg border bg-background p-4 text-center">
                    <div className="text-2xl font-bold">{brandAssets.typographySpecs}</div>
                    <div className="text-sm text-muted-foreground">{t('typographySpecs')}</div>
                  </div>
                  <div className="rounded-lg border bg-background p-4 text-center">
                    <div className="text-2xl font-bold">{brandAssets.logoSets}</div>
                    <div className="text-sm text-muted-foreground">{t('logoSets')}</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </StepperContent>

        {/* Step 4 - Review */}
        <StepperContent step={3}>
          <div className="space-y-6">
            <div>
              <h3 className="mb-2 text-lg font-semibold">{t('reviewTitle')}</h3>
              <p className="text-muted-foreground">{t('reviewDescription')}</p>
            </div>

            <div className="rounded-lg border divide-y">
              <div className="flex justify-between p-4">
                <span className="text-muted-foreground">{t('name')}</span>
                <span className="font-medium">{state.name || '-'}</span>
              </div>
              <div className="flex justify-between p-4">
                <span className="text-muted-foreground">{t('category')}</span>
                <span className="font-medium">
                  {CATEGORY_OPTIONS.find((option) => option.value === state.category)?.label || '-'}
                </span>
              </div>
              <div className="flex justify-between p-4">
                <span className="text-muted-foreground">{t('preset')}</span>
                <span className="font-medium">{t(`presets.${state.preset}`)}</span>
              </div>
              <div className="flex justify-between p-4">
                <span className="text-muted-foreground">Dimensions</span>
                <span className="font-medium">
                  {state.width} × {state.height} px @ {state.dpi} DPI
                </span>
              </div>
              <div className="flex justify-between p-4">
                <span className="text-muted-foreground">{t('selectBrand')}</span>
                <span className="font-medium">
                  {brands.find((b) => String(b.id) === state.brandId)?.name || '-'}
                </span>
              </div>
              {state.tags.length > 0 && (
                <div className="flex justify-between p-4">
                  <span className="text-muted-foreground">{t('tags')}</span>
                  <span className="font-medium">{state.tags.join(', ')}</span>
                </div>
              )}
            </div>
          </div>
        </StepperContent>

        <StepperNavigation
          isNextDisabled={!validateStep(activeStep)}
          isLoading={isCreating}
          completeLabel={t('createAndOpenBuilder')}
          onComplete={handleCreate}
        />
      </Stepper>
    </div>
  )
}
