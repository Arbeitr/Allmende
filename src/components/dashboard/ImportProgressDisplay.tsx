'use client'

import { IconAlertCircle, IconCheck, IconLoader2, IconX } from '@tabler/icons-react'
import { Progress } from '@/components/ui/progress'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { cn } from '@/lib/utils'
import type { UseImportProgressState } from './useImportProgress'

interface ImportProgressDisplayProps {
  state: UseImportProgressState
  translations: {
    importing: string
    processing: string
    documentsProcessed: string
    errors: string
    errorDetails: string
    complete: string
    rolledBack: string
    created: string
    updated: string
    skipped: string
    failed: string
    noErrors: string
    collection: string
    document: string
    error: string
  }
}

export function ImportProgressDisplay({ state, translations: t }: ImportProgressDisplayProps) {
  const { status, progress, errors, result, errorMessage, totalDocuments } = state

  if (status === 'idle') return null

  const overallPercentage = progress && totalDocuments > 0
    ? Math.round((progress.overallProgress / totalDocuments) * 100)
    : 0

  return (
    <div className="space-y-4 rounded-lg border p-4">
      {/* Status Header */}
      <div className="flex items-center gap-2">
        {status === 'connecting' && (
          <>
            <IconLoader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-medium">Connecting...</span>
          </>
        )}
        {status === 'importing' && (
          <>
            <IconLoader2 className="h-5 w-5 animate-spin text-primary" />
            <span className="font-medium">{t.importing}</span>
          </>
        )}
        {status === 'complete' && (
          <>
            <IconCheck className="h-5 w-5 text-green-600" />
            <span className="font-medium text-green-600">{t.complete}</span>
          </>
        )}
        {status === 'error' && (
          <>
            <IconX className="h-5 w-5 text-destructive" />
            <span className="font-medium text-destructive">{errorMessage}</span>
          </>
        )}
        {status === 'rolled-back' && (
          <>
            <IconAlertCircle className="h-5 w-5 text-destructive" />
            <span className="font-medium text-destructive">{t.rolledBack}</span>
          </>
        )}
      </div>

      {/* Progress Bar */}
      {(status === 'importing' || status === 'connecting') && (
        <div className="space-y-2">
          <Progress value={overallPercentage} />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>
              {progress?.collection && `${t.processing} ${progress.collection}`}
            </span>
            <span>
              {progress && `${progress.overallProgress} / ${totalDocuments} ${t.documentsProcessed}`}
            </span>
          </div>
          {progress?.documentName && (
            <p className="text-xs text-muted-foreground truncate">
              {progress.action}: {progress.documentName}
            </p>
          )}
        </div>
      )}

      {/* Results Summary */}
      {status === 'complete' && result && (
        <div className="grid grid-cols-4 gap-4 text-center">
          <div className="rounded-lg bg-green-50 p-3 dark:bg-green-950">
            <p className="text-2xl font-bold text-green-600">{result.summary.created}</p>
            <p className="text-sm text-muted-foreground">{t.created}</p>
          </div>
          <div className="rounded-lg bg-blue-50 p-3 dark:bg-blue-950">
            <p className="text-2xl font-bold text-blue-600">{result.summary.updated}</p>
            <p className="text-sm text-muted-foreground">{t.updated}</p>
          </div>
          <div className="rounded-lg bg-yellow-50 p-3 dark:bg-yellow-950">
            <p className="text-2xl font-bold text-yellow-600">{result.summary.skipped}</p>
            <p className="text-sm text-muted-foreground">{t.skipped}</p>
          </div>
          <div className="rounded-lg bg-red-50 p-3 dark:bg-red-950">
            <p className="text-2xl font-bold text-red-600">{result.summary.errors}</p>
            <p className="text-sm text-muted-foreground">{t.failed}</p>
          </div>
        </div>
      )}

      {/* Rolled back message */}
      {status === 'rolled-back' && errorMessage && (
        <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {errorMessage}
        </div>
      )}

      {/* Errors Accordion */}
      {errors.length > 0 && (
        <Accordion type="single" collapsible className="w-full">
          <AccordionItem value="errors" className="border-destructive/50">
            <AccordionTrigger className="text-destructive hover:no-underline">
              <div className="flex items-center gap-2">
                <IconAlertCircle className="h-4 w-4" />
                <span>{t.errors} ({errors.length})</span>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="max-h-60 overflow-y-auto space-y-2">
                {errors.map((error, index) => (
                  <div
                    key={index}
                    className={cn(
                      'rounded-md bg-destructive/5 p-2 text-sm',
                      'border-l-2 border-destructive'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-destructive">
                          {error.collection}
                          {error.documentName && ` - ${error.documentName}`}
                        </p>
                        <p className="text-xs text-muted-foreground break-all">
                          {error.message}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </div>
  )
}
