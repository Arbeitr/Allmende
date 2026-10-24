'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import {
  IconArrowLeft,
  IconWorldWww,
  IconTemplate,
  IconServer,
  IconSettings,
} from '@tabler/icons-react'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { usePlatformSettings } from '@/components/PlatformSettingsProvider'
import { updatePlatformSettings } from '@/lib/actions/update-platform-settings'

export default function SettingsPage() {
  const t = useTranslations('dashboard.settings')
  const settings = usePlatformSettings()

  const [wordpressSsoEnabled, setWordpressSsoEnabled] = useState(settings.wordpressSsoEnabled)
  const [templateBuilderEnabled, setTemplateBuilderEnabled] = useState(
    settings.templateBuilderEnabled,
  )
  const [yunohostSsoEnabled, setYunohostSsoEnabled] = useState(settings.yunohostSsoEnabled ?? false)
  const [isSaving, setIsSaving] = useState(false)

  async function handleSave() {
    setIsSaving(true)
    const result = await updatePlatformSettings({
      wordpressSsoEnabled,
      templateBuilderEnabled,
      yunohostSsoEnabled,
    })
    setIsSaving(false)
    if ('success' in result) {
      toast.success(t('saveSuccess'))
    } else {
      toast.error(t('saveError'))
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link
          href="/dashboard"
          className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <IconArrowLeft className="h-4 w-4" />
          {t('backToDashboard')}
        </Link>
        <div className="flex items-center gap-3">
          <div className="rounded-full bg-orange-100 p-3">
            <IconSettings className="h-6 w-6 text-orange-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold">{t('title')}</h2>
            <p className="text-sm text-muted-foreground">{t('description')}</p>
          </div>
        </div>
      </div>

      {/* Feature toggle rows */}
      <div className="rounded-lg border bg-card divide-y">
        {/* WordPress SSO */}
        <div className="flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-purple-100 p-2">
              <IconWorldWww className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="font-medium">{t('features.wordpressSso.label')}</p>
              <p className="text-sm text-muted-foreground">
                {t('features.wordpressSso.description')}
              </p>
            </div>
          </div>
          <Switch
            checked={wordpressSsoEnabled}
            onCheckedChange={setWordpressSsoEnabled}
            aria-label={t('features.wordpressSso.label')}
          />
        </div>

        {/* Template Builder */}
        <div className="flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-blue-100 p-2">
              <IconTemplate className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="font-medium">{t('features.templateBuilder.label')}</p>
              <p className="text-sm text-muted-foreground">
                {t('features.templateBuilder.description')}
              </p>
            </div>
          </div>
          <Switch
            checked={templateBuilderEnabled}
            onCheckedChange={setTemplateBuilderEnabled}
            aria-label={t('features.templateBuilder.label')}
          />
        </div>

        {/* YunoHost SSO */}
        <div className="flex items-center justify-between p-6">
          <div className="flex items-center gap-4">
            <div className="rounded-full bg-teal-100 p-2">
              <IconServer className="h-5 w-5 text-teal-600" />
            </div>
            <div>
              <p className="font-medium">{t('features.yunohostSso.label')}</p>
              <p className="text-sm text-muted-foreground">
                {t('features.yunohostSso.description')}
              </p>
            </div>
          </div>
          <Switch
            checked={yunohostSsoEnabled}
            onCheckedChange={setYunohostSsoEnabled}
            aria-label={t('features.yunohostSso.label')}
          />
        </div>
      </div>

      {/* Save button */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving}>
          {isSaving ? '…' : t('saveChanges')}
        </Button>
      </div>
    </div>
  )
}
