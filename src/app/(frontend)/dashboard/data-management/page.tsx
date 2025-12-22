'use client'

import { useState, useRef } from 'react'
import { useTranslations } from 'next-intl'
import {
  IconDownload,
  IconUpload,
  IconFileDownload,
  IconFileUpload,
  IconLoader2,
  IconCheck,
  IconX,
} from '@tabler/icons-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Progress } from '@/components/ui/progress'
import { ImportProgressDisplay } from '@/components/dashboard/ImportProgressDisplay'
import { useImportProgress } from '@/components/dashboard/useImportProgress'

// Collections available for export
const COLLECTIONS = [
  'users',
  'media',
  'brands',
  'color-palettes',
  'typography-specs',
  'logo-sets',
  'iconography-guidelines',
  'imagery-guidelines',
  'layout-systems',
  'guidelines',
  'downloadable-assets',
  'templates',
  'user-creations',
] as const

type Collection = typeof COLLECTIONS[number]

export default function DataManagementPage() {
  const t = useTranslations('dataManagement')
  const tCommon = useTranslations('common')

  // Export state
  const [selectedCollections, setSelectedCollections] = useState<Set<Collection>>(
    new Set(COLLECTIONS)
  )
  const [exportMode, setExportMode] = useState<'full' | 'metadata'>('full')
  const [isExporting, setIsExporting] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  // Import state
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [importMode, setImportMode] = useState<'upsert' | 'skip' | 'overwrite'>('upsert')
  const [skipExisting, setSkipExisting] = useState(false)
  const importProgress = useImportProgress()

  // Toggle collection selection
  const toggleCollection = (collection: Collection) => {
    const newSelected = new Set(selectedCollections)
    if (newSelected.has(collection)) {
      newSelected.delete(collection)
    } else {
      newSelected.add(collection)
    }
    setSelectedCollections(newSelected)
  }

  // Select/deselect all collections
  const toggleAllCollections = () => {
    if (selectedCollections.size === COLLECTIONS.length) {
      setSelectedCollections(new Set())
    } else {
      setSelectedCollections(new Set(COLLECTIONS))
    }
  }

  // Handle export
  const handleExport = async () => {
    setIsExporting(true)
    setExportError(null)

    try {
      const params = new URLSearchParams()
      if (exportMode === 'metadata') {
        params.set('mode', 'metadata')
      }
      // Add selected collections
      selectedCollections.forEach((c) => params.append('collections', c))

      const response = await fetch(`/api/data-export?${params.toString()}`)

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.message || 'Export failed')
      }

      // Download the JSON file
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const timestamp = new Date().toISOString().split('T')[0]
      a.download = `brand-platform-export-${exportMode}-${timestamp}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Export failed')
    } finally {
      setIsExporting(false)
    }
  }

  // Handle file selection
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      importProgress.reset()
    }
  }

  // Handle import
  const handleImport = async () => {
    if (!selectedFile) return
    await importProgress.startImport(selectedFile, importMode, skipExisting)
  }

  // Reset import
  const handleResetImport = () => {
    setSelectedFile(null)
    importProgress.reset()
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Export Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconDownload className="h-5 w-5" />
              {t('export.title')}
            </CardTitle>
            <CardDescription>{t('export.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Export Mode */}
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('export.mode')}</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportMode"
                    value="full"
                    checked={exportMode === 'full'}
                    onChange={() => setExportMode('full')}
                    className="h-4 w-4"
                  />
                  <span className="text-sm">{t('export.modeFull')}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="exportMode"
                    value="metadata"
                    checked={exportMode === 'metadata'}
                    onChange={() => setExportMode('metadata')}
                    className="h-4 w-4"
                  />
                  <span className="text-sm">{t('export.modeMetadata')}</span>
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                {exportMode === 'full' ? t('export.modeFullDesc') : t('export.modeMetadataDesc')}
              </p>
            </div>

            {/* Collection Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium">{t('export.collections')}</label>
                <Button variant="ghost" size="sm" onClick={toggleAllCollections}>
                  {selectedCollections.size === COLLECTIONS.length
                    ? t('export.deselectAll')
                    : t('export.selectAll')}
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-2 rounded-md border p-3 max-h-48 overflow-y-auto">
                {COLLECTIONS.map((collection) => (
                  <Checkbox
                    key={collection}
                    id={`export-${collection}`}
                    checked={selectedCollections.has(collection)}
                    onCheckedChange={() => toggleCollection(collection)}
                    label={collection}
                  />
                ))}
              </div>
            </div>

            {/* Export Error */}
            {exportError && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {exportError}
              </div>
            )}

            {/* Export Button */}
            <Button
              onClick={handleExport}
              disabled={isExporting || selectedCollections.size === 0}
              className="w-full"
            >
              {isExporting ? (
                <>
                  <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t('export.exporting')}
                </>
              ) : (
                <>
                  <IconFileDownload className="mr-2 h-4 w-4" />
                  {t('export.button')}
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Import Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <IconUpload className="h-5 w-5" />
              {t('import.title')}
            </CardTitle>
            <CardDescription>{t('import.description')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* File Selection */}
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('import.file')}</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleFileSelect}
                className="w-full rounded-md border p-2 text-sm file:mr-4 file:rounded file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-medium file:text-primary-foreground hover:file:bg-primary/90"
              />
              {selectedFile && (
                <p className="text-xs text-muted-foreground">
                  {t('import.selectedFile')}: {selectedFile.name} (
                  {(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                </p>
              )}
            </div>

            {/* Import Mode */}
            <div className="space-y-2">
              <label className="text-sm font-medium">{t('import.mode')}</label>
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="importMode"
                    value="upsert"
                    checked={importMode === 'upsert'}
                    onChange={() => setImportMode('upsert')}
                    className="h-4 w-4"
                  />
                  <span className="text-sm">{t('import.modeUpsert')}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="importMode"
                    value="skip"
                    checked={importMode === 'skip'}
                    onChange={() => setImportMode('skip')}
                    className="h-4 w-4"
                  />
                  <span className="text-sm">{t('import.modeSkip')}</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="importMode"
                    value="overwrite"
                    checked={importMode === 'overwrite'}
                    onChange={() => setImportMode('overwrite')}
                    className="h-4 w-4"
                  />
                  <span className="text-sm">{t('import.modeOverwrite')}</span>
                </label>
              </div>
              <p className="text-xs text-muted-foreground">
                {importMode === 'upsert' && t('import.modeUpsertDesc')}
                {importMode === 'skip' && t('import.modeSkipDesc')}
                {importMode === 'overwrite' && t('import.modeOverwriteDesc')}
              </p>
            </div>

            {/* Import Progress */}
            {importProgress.status !== 'idle' && (
              <ImportProgressDisplay
                state={importProgress}
                translations={{
                  importing: t('import.importing'),
                  processing: t('import.processing'),
                  documentsProcessed: t('import.documentsProcessed'),
                  errors: t('import.errors'),
                  errorDetails: t('import.errorDetails'),
                  complete: t('import.complete'),
                  rolledBack: t('import.rolledBack'),
                  created: t('import.created'),
                  updated: t('import.updated'),
                  skipped: t('import.skipped'),
                  failed: t('import.failed'),
                  noErrors: t('import.noErrors'),
                  collection: t('import.collection'),
                  document: t('import.document'),
                  error: t('import.error'),
                }}
              />
            )}

            {/* Import Actions */}
            <div className="flex gap-2">
              <Button
                onClick={handleImport}
                disabled={
                  !selectedFile ||
                  importProgress.status === 'connecting' ||
                  importProgress.status === 'importing'
                }
                className="flex-1"
              >
                {importProgress.status === 'connecting' ||
                importProgress.status === 'importing' ? (
                  <>
                    <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('import.importing')}
                  </>
                ) : (
                  <>
                    <IconFileUpload className="mr-2 h-4 w-4" />
                    {t('import.button')}
                  </>
                )}
              </Button>
              {(importProgress.status === 'complete' ||
                importProgress.status === 'error' ||
                importProgress.status === 'rolled-back') && (
                <Button variant="outline" onClick={handleResetImport}>
                  {t('import.reset')}
                </Button>
              )}
            </div>

            {/* Warning */}
            <div className="rounded-md bg-yellow-50 p-3 text-sm text-yellow-800 dark:bg-yellow-950 dark:text-yellow-200">
              <strong>{t('import.warning')}:</strong> {t('import.warningText')}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
