'use client'

import { useEffect, useState } from 'react'
import { DEBUG } from '@/lib/canvas/snapping'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

interface DebugPanelProps {
  snapManager: any // SnapManager instance
}

export function SnappingDebugPanel({ snapManager }: DebugPanelProps) {
  const [isEnabled, setIsEnabled] = useState(false)
  const [stats, setStats] = useState<any>(null)

  useEffect(() => {
    if (!isEnabled || !snapManager) return

    // Update stats every 100ms
    const interval = setInterval(() => {
      if (snapManager.spatialIndex) {
        setStats(snapManager.spatialIndex.getCacheStats())
      }
    }, 100)

    return () => clearInterval(interval)
  }, [isEnabled, snapManager])

  const toggleDebug = () => {
    const newState = !isEnabled
    setIsEnabled(newState)
    DEBUG.setEnabled(newState)
  }

  if (!snapManager) return null

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="rounded-lg border bg-background/95 p-3 shadow-lg backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={isEnabled ? 'default' : 'outline'}
            onClick={toggleDebug}
            className="gap-2"
          >
            🔍 Debug
          </Button>
          
          {isEnabled && stats && (
            <div className="flex gap-2 text-xs">
              <Badge variant="outline">
                Cache: {stats.size}/{stats.maxSize}
              </Badge>
              <Badge variant="outline">
                {stats.utilization}
              </Badge>
            </div>
          )}
        </div>
        
        {isEnabled && (
          <div className="mt-2 space-y-1 text-xs text-muted-foreground">
            <p>Open DevTools Console to see logs:</p>
            <ul className="ml-4 list-disc space-y-0.5">
              <li className="text-[#FF007F]">MANAGER - lifecycle events</li>
              <li className="text-[#00D4FF]">DETECT - guide detection</li>
              <li className="text-[#00FF88]">SNAP - position calculations</li>
              <li className="text-[#FFB800]">SPATIAL - spatial index ops</li>
            </ul>
          </div>
        )}
      </div>
    </div>
  )
}
