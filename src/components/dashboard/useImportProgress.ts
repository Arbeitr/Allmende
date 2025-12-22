'use client'

import { useState, useCallback, useRef } from 'react'

export interface ImportError {
  collection: string
  documentId?: string
  documentName?: string
  message: string
}

export interface ImportProgress {
  collection: string
  current: number
  total: number
  overallProgress: number
  overallTotal: number
  action: 'created' | 'updated' | 'skipped'
  documentName?: string
}

export interface CollectionResult {
  total: number
  created: number
  updated: number
  skipped: number
  errors: ImportError[]
}

export interface ImportResult {
  summary: {
    total: number
    created: number
    updated: number
    skipped: number
    errors: number
  }
  collections: Record<string, CollectionResult>
}

export type ImportStatus = 'idle' | 'connecting' | 'importing' | 'complete' | 'error' | 'rolled-back'

export interface UseImportProgressState {
  status: ImportStatus
  currentCollection: string | null
  progress: ImportProgress | null
  errors: ImportError[]
  result: ImportResult | null
  errorMessage: string | null
  totalCollections: number
  totalDocuments: number
  collections: string[]
}

export interface UseImportProgressReturn extends UseImportProgressState {
  startImport: (file: File, mode: string, skipExisting: boolean) => Promise<void>
  reset: () => void
}

const initialState: UseImportProgressState = {
  status: 'idle',
  currentCollection: null,
  progress: null,
  errors: [],
  result: null,
  errorMessage: null,
  totalCollections: 0,
  totalDocuments: 0,
  collections: [],
}

export function useImportProgress(): UseImportProgressReturn {
  const [state, setState] = useState<UseImportProgressState>(initialState)
  const abortControllerRef = useRef<AbortController | null>(null)

  const reset = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      abortControllerRef.current = null
    }
    setState(initialState)
  }, [])

  const startImport = useCallback(async (file: File, mode: string, skipExisting: boolean) => {
    // Reset state
    setState({ ...initialState, status: 'connecting' })

    // Create abort controller for cleanup
    abortControllerRef.current = new AbortController()

    try {
      // Read file content
      const fileContent = await file.text()
      let jsonData: unknown

      try {
        jsonData = JSON.parse(fileContent)
      } catch {
        setState(prev => ({
          ...prev,
          status: 'error',
          errorMessage: 'Invalid JSON file. Please check the file format.',
        }))
        return
      }

      // Build URL with query params
      const url = new URL('/api/data-import/stream', window.location.origin)
      url.searchParams.set('mode', mode)
      if (skipExisting) {
        url.searchParams.set('skipExisting', 'true')
      }

      // Start SSE connection via POST
      const response = await fetch(url.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(jsonData),
        signal: abortControllerRef.current.signal,
      })

      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status}`)
      }

      if (!response.body) {
        throw new Error('No response body')
      }

      setState(prev => ({ ...prev, status: 'importing' }))

      // Read SSE stream
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        
        // Process complete SSE events
        const lines = buffer.split('\n\n')
        buffer = lines.pop() || '' // Keep incomplete event in buffer

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const eventData = JSON.parse(line.slice(6))
              processEvent(eventData, setState)
            } catch (e) {
              console.error('Failed to parse SSE event:', e)
            }
          }
        }
      }

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return // Intentionally aborted
      }

      setState(prev => ({
        ...prev,
        status: 'error',
        errorMessage: error instanceof Error ? error.message : 'Unknown error occurred',
      }))
    }
  }, [])

  return {
    ...state,
    startImport,
    reset,
  }
}

function processEvent(
  event: Record<string, unknown>,
  setState: React.Dispatch<React.SetStateAction<UseImportProgressState>>
) {
  const type = event.type as string

  switch (type) {
    case 'start':
      setState(prev => ({
        ...prev,
        status: 'importing',
        totalCollections: event.totalCollections as number,
        totalDocuments: event.totalDocuments as number,
        collections: event.collections as string[],
      }))
      break

    case 'collection-start':
      setState(prev => ({
        ...prev,
        currentCollection: event.collection as string,
      }))
      break

    case 'progress':
      setState(prev => ({
        ...prev,
        progress: {
          collection: event.collection as string,
          current: event.current as number,
          total: event.total as number,
          overallProgress: event.overallProgress as number,
          overallTotal: event.overallTotal as number,
          action: event.action as 'created' | 'updated' | 'skipped',
          documentName: event.documentName as string | undefined,
        },
      }))
      break

    case 'document-error':
      setState(prev => ({
        ...prev,
        errors: [
          ...prev.errors,
          {
            collection: event.collection as string,
            documentId: event.documentId as string | undefined,
            documentName: event.documentName as string | undefined,
            message: event.message as string,
          },
        ],
      }))
      break

    case 'collection-complete':
      // Just update - we'll get final results in 'complete'
      break

    case 'complete':
      setState(prev => ({
        ...prev,
        status: 'complete',
        result: {
          summary: event.summary as ImportResult['summary'],
          collections: event.collections as Record<string, CollectionResult>,
        },
      }))
      break

    case 'rollback':
      setState(prev => ({
        ...prev,
        status: 'rolled-back',
        errorMessage: event.message as string,
      }))
      break

    case 'error':
      if ((event as { fatal?: boolean }).fatal) {
        setState(prev => ({
          ...prev,
          status: 'error',
          errorMessage: event.message as string,
        }))
      }
      break
  }
}
