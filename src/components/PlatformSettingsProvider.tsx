'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { ResolvedPlatformSettings } from '@/lib/platform-settings'

const PlatformSettingsContext = createContext<ResolvedPlatformSettings | undefined>(undefined)

export function usePlatformSettings(): ResolvedPlatformSettings {
  const context = useContext(PlatformSettingsContext)
  if (context === undefined) {
    throw new Error('usePlatformSettings must be used within a PlatformSettingsProvider')
  }
  return context
}

interface PlatformSettingsProviderProps {
  children: ReactNode
  initialSettings: ResolvedPlatformSettings
}

export function PlatformSettingsProvider({
  children,
  initialSettings,
}: PlatformSettingsProviderProps) {
  return (
    <PlatformSettingsContext.Provider value={initialSettings}>
      {children}
    </PlatformSettingsContext.Provider>
  )
}
