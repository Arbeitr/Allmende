'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  IconShieldLock,
  IconShieldCheck,
  IconShieldOff,
  IconLoader2,
  IconCopy,
  IconCheck,
  IconDownload,
  IconQrcode,
  IconInfoCircle,
  IconExternalLink,
} from '@tabler/icons-react'
import { QRCodeSVG } from 'qrcode.react'
import { useSession, twoFactor, authClient } from '@/lib/auth-client'
import { completeYunohostSetup } from '@/lib/actions/complete-yunohost-setup'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'

export default function TwoFactorClient({
  setupRequired = false,
  setupPw = null,
  pocketIdUrl = null,
}: {
  setupRequired?: boolean
  setupPw?: string | null
  pocketIdUrl?: string | null
}) {
  const { data: session, isPending: sessionPending } = useSession()
  const router = useRouter()
  const t = useTranslations('twoFactor')

  const [isEnabled, setIsEnabled] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [setupData, setSetupData] = useState<{ totpURI?: string; backupCodes?: string[] } | null>(
    null,
  )
  const [verificationCode, setVerificationCode] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [copiedBackupCodes, setCopiedBackupCodes] = useState(false)
  const [disablePassword, setDisablePassword] = useState('')
  const [enablePassword, setEnablePassword] = useState('')
  const [showManualEntry, setShowManualEntry] = useState(false)

  // Redirect if not logged in
  useEffect(() => {
    if (!sessionPending && !session?.user) {
      router.push('/login')
    }
  }, [session, sessionPending, router])

  // Check 2FA status on mount
  useEffect(() => {
    async function checkStatus() {
      if (!session?.user) return

      try {
        // Check if user has 2FA enabled by looking at session data
        // The twoFactorEnabled field should be in the user object if 2FA is enabled
        const user = session.user as { twoFactorEnabled?: boolean }
        setIsEnabled(!!user.twoFactorEnabled)
      } catch {
        // If we can't determine, assume not enabled
        setIsEnabled(false)
      } finally {
        setIsLoading(false)
      }
    }

    if (session?.user) {
      checkStatus()
    }
  }, [session])

  const handleEnable2FA = async () => {
    // When setupRequired, use the server-provided password instead of a user-entered one
    const password = setupRequired ? (setupPw ?? '') : enablePassword
    if (!password) {
      setError(t('errors.passwordRequired'))
      return
    }

    setError('')
    setSuccess('')
    setIsLoading(true)

    try {
      const result = await twoFactor.enable({
        password: setupRequired ? (setupPw ?? '') : enablePassword,
      })

      if (result.error) {
        setError(result.error.message || t('errors.enableFailed'))
        return
      }

      if (result.data && 'totpURI' in result.data) {
        setSetupData({
          totpURI: result.data.totpURI,
          backupCodes: result.data.backupCodes,
        })
      }
    } catch {
      setError(t('errors.enableFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerify2FA = async () => {
    if (!verificationCode || verificationCode.length !== 6) {
      setError(t('errors.invalidCode'))
      return
    }

    setError('')
    setIsLoading(true)

    try {
      const result = await twoFactor.verifyTotp({
        code: verificationCode,
      })

      if (result.error) {
        setError(result.error.message || t('errors.verifyFailed'))
        return
      }

      setIsEnabled(true)
      setSetupData(null)
      setVerificationCode('')
      setSuccess(t('success.enabled'))

      // If this is an OIDC SSO setup flow, finalize the account and re-authenticate
      if (setupRequired) {
        await completeYunohostSetup()
        await authClient.signIn.social({
          provider: 'yunohost',
          callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
        })
      }
    } catch {
      setError(t('errors.verifyFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const handleDisable2FA = async () => {
    if (!disablePassword) {
      setError(t('errors.passwordRequired'))
      return
    }

    setError('')
    setIsLoading(true)

    try {
      const result = await twoFactor.disable({
        password: disablePassword,
      })

      if (result.error) {
        setError(result.error.message || t('errors.disableFailed'))
        return
      }

      setIsEnabled(false)
      setDisablePassword('')
      setSuccess(t('success.disabled'))
    } catch {
      setError(t('errors.disableFailed'))
    } finally {
      setIsLoading(false)
    }
  }

  const copyBackupCodes = () => {
    if (setupData?.backupCodes) {
      navigator.clipboard.writeText(setupData.backupCodes.join('\n'))
      setCopiedBackupCodes(true)
      setTimeout(() => setCopiedBackupCodes(false), 2000)
    }
  }

  const downloadBackupCodes = () => {
    if (!setupData?.backupCodes) return
    const date = new Date().toISOString().split('T')[0]
    const content = `Brand Platform Backup Codes\nGenerated: ${date}\n\n${setupData.backupCodes.join('\n')}`
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'brand-platform-backup-codes.txt'
    a.click()
    URL.revokeObjectURL(url)
  }

  if (sessionPending || isLoading) {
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
            <IconShieldLock className="h-8 w-8 text-primary" />
            <div>
              <CardTitle as="h1">{setupRequired ? t('yunohostSetup.title') : t('title')}</CardTitle>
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

          {success && (
            <Alert>
              <IconShieldCheck className="h-4 w-4" />
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          {/* Status indicator */}
          <div className="flex items-center gap-3 rounded-lg border p-4">
            {isEnabled ? (
              <>
                <IconShieldCheck className="h-6 w-6 text-green-600" />
                <div className="flex-1">
                  <p className="font-medium text-green-600">{t('status.enabled')}</p>
                  <p className="text-sm text-muted-foreground">{t('status.enabledDesc')}</p>
                </div>
              </>
            ) : (
              <>
                <IconShieldOff className="h-6 w-6 text-yellow-600" />
                <div className="flex-1">
                  <p className="font-medium text-yellow-600">{t('status.disabled')}</p>
                  <p className="text-sm text-muted-foreground">{t('status.disabledDesc')}</p>
                </div>
              </>
            )}
          </div>

          {/* Setup flow */}
          {!isEnabled && !setupData && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('setup.intro')}</p>
              {setupRequired ? (
                <>
                  <Alert>
                    <IconInfoCircle className="h-4 w-4" />
                    <AlertDescription>{t('yunohostSetup.banner')}</AlertDescription>
                  </Alert>
                  {pocketIdUrl && (
                    <Alert>
                      <IconExternalLink className="h-4 w-4" />
                      <AlertDescription>
                        {t('yunohostSetup.pocketIdReminder')}{' '}
                        <a
                          href={pocketIdUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium underline underline-offset-4"
                        >
                          {t('yunohostSetup.pocketIdButton')}
                        </a>
                      </AlertDescription>
                    </Alert>
                  )}
                  <Button onClick={handleEnable2FA} disabled={isLoading}>
                    {isLoading ? (
                      <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <IconShieldLock className="mr-2 h-4 w-4" />
                    )}
                    {t('setup.enableButton')}
                  </Button>
                </>
              ) : (
                <div className="flex gap-3">
                  <Input
                    type="password"
                    placeholder={t('setup.passwordPlaceholder')}
                    value={enablePassword}
                    onChange={(e) => setEnablePassword(e.target.value)}
                    className="max-w-64"
                  />
                  <Button onClick={handleEnable2FA} disabled={isLoading || !enablePassword}>
                    {isLoading ? (
                      <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <IconShieldLock className="mr-2 h-4 w-4" />
                    )}
                    {t('setup.enableButton')}
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* QR Code and verification */}
          {setupData && (
            <div className="space-y-6">
              <div className="space-y-4">
                <h3 className="font-medium">{t('setup.step1')}</h3>
                <p className="text-sm text-muted-foreground">{t('setup.step1Desc')}</p>

                {setupData.totpURI && (
                  <div className="space-y-4">
                    <div className="flex justify-center rounded-lg border bg-white p-6">
                      <QRCodeSVG
                        value={setupData.totpURI}
                        size={200}
                        level="M"
                        includeMargin={true}
                      />
                    </div>

                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => setShowManualEntry(!showManualEntry)}
                        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
                      >
                        <IconQrcode className="h-4 w-4" />
                        {showManualEntry ? t('setup.hideManualEntry') : t('setup.showManualEntry')}
                      </button>

                      {showManualEntry && (
                        <div className="mt-3 rounded-lg border bg-muted p-3">
                          <p className="mb-2 text-xs text-muted-foreground">
                            {t('setup.manualEntry')}
                          </p>
                          <code className="block break-all text-xs">{setupData.totpURI}</code>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {setupData.backupCodes && setupData.backupCodes.length > 0 && (
                <div className="space-y-4">
                  <h3 className="font-medium">{t('setup.backupCodes')}</h3>
                  <p className="text-sm text-muted-foreground">{t('setup.backupCodesDesc')}</p>

                  <div className="rounded-lg border bg-muted p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-medium">{t('setup.yourBackupCodes')}</span>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={copyBackupCodes}>
                          {copiedBackupCodes ? (
                            <IconCheck className="mr-1 h-4 w-4" />
                          ) : (
                            <IconCopy className="mr-1 h-4 w-4" />
                          )}
                          {copiedBackupCodes ? t('copied') : t('copy')}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={downloadBackupCodes}>
                          <IconDownload className="mr-1 h-4 w-4" />
                          {t('download')}
                        </Button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {setupData.backupCodes.map((code, i) => (
                        <code key={i} className="rounded bg-background p-2 text-center text-sm">
                          {code}
                        </code>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="font-medium">{t('setup.step2')}</h3>
                <p className="text-sm text-muted-foreground">{t('setup.step2Desc')}</p>

                <div className="flex gap-3">
                  <Input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    placeholder="000000"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    className="max-w-32 text-center text-lg tracking-widest"
                  />
                  <Button
                    onClick={handleVerify2FA}
                    disabled={isLoading || verificationCode.length !== 6}
                  >
                    {isLoading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t('setup.verifyButton')}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Disable section — hidden during OIDC SSO setup flow */}
          {isEnabled && !setupRequired && (
            <div className="space-y-4 border-t pt-6">
              <h3 className="font-medium text-destructive">{t('disable.title')}</h3>
              <p className="text-sm text-muted-foreground">{t('disable.warning')}</p>

              <div className="flex gap-3">
                <Input
                  type="password"
                  placeholder={t('disable.passwordPlaceholder')}
                  value={disablePassword}
                  onChange={(e) => setDisablePassword(e.target.value)}
                  className="max-w-64"
                />
                <Button
                  variant="destructive"
                  onClick={handleDisable2FA}
                  disabled={isLoading || !disablePassword}
                >
                  {isLoading && <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('disable.button')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
