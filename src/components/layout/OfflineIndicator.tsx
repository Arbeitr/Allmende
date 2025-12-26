'use client'

import { useState, useEffect } from 'react'
import { IconWifiOff, IconWifi } from '@tabler/icons-react'
import { cn } from '@/lib/utils'

/**
 * Hook to track online/offline status
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    // Set initial state
    setIsOnline(navigator.onLine)

    const handleOnline = () => setIsOnline(true)
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return isOnline
}

interface OfflineIndicatorProps {
  className?: string
  showOnlineStatus?: boolean
}

/**
 * Visual indicator for offline status
 * Shows a badge in the header when the app is offline
 */
export function OfflineIndicator({ className, showOnlineStatus = false }: OfflineIndicatorProps) {
  const isOnline = useOnlineStatus()
  const [showReconnected, setShowReconnected] = useState(false)
  const [wasOffline, setWasOffline] = useState(false)

  useEffect(() => {
    if (!isOnline) {
      setWasOffline(true)
    } else if (wasOffline && isOnline) {
      // Show "reconnected" message briefly
      setShowReconnected(true)
      const timer = setTimeout(() => {
        setShowReconnected(false)
        setWasOffline(false)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [isOnline, wasOffline])

  // Don't show anything if online (unless showOnlineStatus is true or just reconnected)
  if (isOnline && !showReconnected && !showOnlineStatus) {
    return null
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-all duration-300',
        isOnline
          ? showReconnected
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
          : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
        className
      )}
      role="status"
      aria-live="polite"
    >
      {isOnline ? (
        <>
          <IconWifi className="h-3.5 w-3.5" />
          <span>{showReconnected ? 'Reconnected' : 'Online'}</span>
        </>
      ) : (
        <>
          <IconWifiOff className="h-3.5 w-3.5" />
          <span>Offline</span>
        </>
      )}
    </div>
  )
}

/**
 * Offline banner that appears at the top of the page
 * Use this for more prominent offline indication
 */
export function OfflineBanner() {
  const isOnline = useOnlineStatus()

  if (isOnline) return null

  return (
    <div
      className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-2 text-sm font-medium text-white"
      role="alert"
    >
      <IconWifiOff className="h-4 w-4" />
      <span>You&apos;re offline. Some features may be limited.</span>
    </div>
  )
}
