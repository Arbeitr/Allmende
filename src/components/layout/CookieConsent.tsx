'use client'

import { useState, useEffect } from 'react'

const CONSENT_KEY = 'cookie-consent'

export function CookieConsent() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const consent = localStorage.getItem(CONSENT_KEY)
    if (!consent) {
      setShow(true)
    }
  }, [])

  function dismiss() {
    localStorage.setItem(CONSENT_KEY, 'acknowledged')
    setShow(false)
  }

  if (!show) return null

  return (
    <div
      role="dialog"
      aria-label="Cookie notice"
      className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background p-4 shadow-lg"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          This site uses essential cookies for authentication and session management. No tracking
          cookies are used.
        </p>
        <button
          onClick={dismiss}
          className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90"
        >
          OK
        </button>
      </div>
    </div>
  )
}
