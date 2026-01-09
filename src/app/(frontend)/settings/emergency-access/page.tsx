'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  IconKey,
  IconLoader2,
  IconCopy,
  IconCheck,
  IconDownload,
  IconAlertTriangle,
  IconShieldCheck,
} from '@tabler/icons-react'
import { useSession } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'

interface EmergencyCredentials {
  token: string
  expiresAt: number
  backupCodes: string[]
  backupCodesFormatted: string
  backupCodesDownload: string
}

export default function EmergencyAccessPage() {
  const { data: session, isPending: sessionPending } = useSession()
  const router = useRouter()
  const t = useTranslations('emergencyAccess')

  const [isLoading, setIsLoading] = useState(false)
  const [credentials, setCredentials] = useState<EmergencyCredentials | null>(null)
  const [error, setError] = useState('')
  const [copiedToken, setCopiedToken] = useState(false)
  const [copiedCodes, setCopiedCodes] = useState(false)

  // Redirect if not logged in
  useEffect(() => {
    if (!sessionPending && !session?.user) {
      router.push('/login')
    }
  }, [session, sessionPending, router])

  const generateCredentials = async () => {
    setError('')
    setIsLoading(true)

    try {
      const response = await fetch('/api/auth/emergency-credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || t('errors.generateFailed'))
      }

      const data = await response.json()
      setCredentials(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('errors.generateFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const copyToken = () => {
    if (credentials?.token) {
      navigator.clipboard.writeText(credentials.token)
      setCopiedToken(true)
      setTimeout(() => setCopiedToken(false), 2000)
    }
  }

  const copyBackupCodes = () => {
    if (credentials?.backupCodesFormatted) {
      navigator.clipboard.writeText(credentials.backupCodesFormatted)
      setCopiedCodes(true)
      setTimeout(() => setCopiedCodes(false), 2000)
    }
  }

  const downloadBackupCodes = () => {
    if (credentials?.backupCodesDownload) {
      const blob = new Blob([credentials.backupCodesDownload], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'brand-platform-backup-codes.txt'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
    }
  }

  const formatExpiryDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  if (sessionPending) {
    return (
      <div className="container mx-auto max-w-2xl py-12">
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <IconLoader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-2xl py-12">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <IconKey className="h-8 w-8 text-primary" />
            <div>
              <CardTitle>{t('title')}</CardTitle>
              <CardDescription>{t('description')}</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Explanation */}
          <Alert>
            <IconAlertTriangle className="h-4 w-4" />
            <AlertDescription>{t('explanation')}</AlertDescription>
          </Alert>

          {/* No credentials generated yet */}
          {!credentials && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('noCredentials')}</p>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button disabled={isLoading}>
                    {isLoading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t('generateButton')}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>{t('confirmDialog.title')}</AlertDialogTitle>
                    <AlertDialogDescription>
                      {t('confirmDialog.description')}
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>{t('confirmDialog.cancel')}</AlertDialogCancel>
                    <AlertDialogAction onClick={generateCredentials}>
                      {t('confirmDialog.confirm')}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          )}

          {/* Credentials generated - show them */}
          {credentials && (
            <div className="space-y-6">
              <Alert className="border-green-500 bg-green-50 dark:bg-green-950">
                <IconShieldCheck className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-green-800 dark:text-green-200">
                  {t('generated.success')}
                </AlertDescription>
              </Alert>

              {/* Warning about one-time display */}
              <Alert variant="destructive">
                <IconAlertTriangle className="h-4 w-4" />
                <AlertDescription>{t('generated.warning')}</AlertDescription>
              </Alert>

              {/* Emergency Token */}
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{t('token.title')}</h3>
                <p className="text-sm text-muted-foreground">{t('token.description')}</p>
                <p className="text-sm text-muted-foreground">
                  {t('token.expiresAt', { date: formatExpiryDate(credentials.expiresAt) })}
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 overflow-x-auto rounded bg-muted p-3 text-xs">
                    {credentials.token}
                  </code>
                  <Button variant="outline" size="icon" onClick={copyToken}>
                    {copiedToken ? (
                      <IconCheck className="h-4 w-4 text-green-600" />
                    ) : (
                      <IconCopy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              {/* Backup Codes */}
              <div className="space-y-2">
                <h3 className="text-lg font-semibold">{t('backupCodes.title')}</h3>
                <p className="text-sm text-muted-foreground">{t('backupCodes.description')}</p>
                <div className="grid grid-cols-2 gap-2 rounded border bg-muted p-4">
                  {credentials.backupCodes.map((code, index) => (
                    <code key={index} className="text-sm font-mono">
                      {(index + 1).toString().padStart(2, '0')}. {code.slice(0, 4)}-{code.slice(4)}
                    </code>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={copyBackupCodes}>
                    {copiedCodes ? (
                      <IconCheck className="mr-2 h-4 w-4 text-green-600" />
                    ) : (
                      <IconCopy className="mr-2 h-4 w-4" />
                    )}
                    {copiedCodes ? t('copied') : t('copy')}
                  </Button>
                  <Button variant="outline" onClick={downloadBackupCodes}>
                    <IconDownload className="mr-2 h-4 w-4" />
                    {t('download')}
                  </Button>
                </div>
              </div>

              {/* Regenerate button */}
              <div className="border-t pt-6">
                <h3 className="text-lg font-semibold">{t('regenerate.title')}</h3>
                <p className="mb-4 text-sm text-muted-foreground">{t('regenerate.description')}</p>

                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" disabled={isLoading}>
                      {isLoading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                      {t('regenerate.button')}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{t('regenerate.confirmTitle')}</AlertDialogTitle>
                      <AlertDialogDescription>
                        {t('regenerate.confirmDescription')}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>{t('confirmDialog.cancel')}</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={generateCredentials}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        {t('regenerate.confirmButton')}
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
