'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { IconLink, IconLoader2, IconServer, IconUnlink } from '@tabler/icons-react'
import { useSession, authClient } from '@/lib/auth-client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

type LinkedAccount = {
  id: string
  providerId: string
  accountId: string
  createdAt?: Date | null
}

export default function ConnectedAccountsPage() {
  const { data: session, isPending: sessionPending } = useSession()
  const router = useRouter()
  const t = useTranslations('connectedAccountsPage')

  const [accounts, setAccounts] = useState<LinkedAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isLinking, setIsLinking] = useState(false)
  const [unlinkingId, setUnlinkingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Redirect if not logged in
  useEffect(() => {
    if (!sessionPending && !session?.user) {
      router.push('/login')
    }
  }, [session, sessionPending, router])

  // Fetch linked accounts
  useEffect(() => {
    async function fetchAccounts() {
      if (!session?.user) return
      try {
        const result = await authClient.listAccounts()
        if (result.data) {
          setAccounts(result.data)
        }
      } catch {
        // Ignore — show empty state
      } finally {
        setIsLoading(false)
      }
    }
    if (session?.user) {
      fetchAccounts()
    }
  }, [session])

  const yunohostAccount = accounts.find((a) => a.providerId === 'yunohost')

  const handleConnect = async () => {
    setIsLinking(true)
    setError('')
    try {
      await authClient.signIn.social({
        provider: 'yunohost',
        callbackURL: `${window.location.origin}/api/auth/yunohost/finalize`,
      })
    } catch {
      setError(t('errors.connectFailed'))
      setIsLinking(false)
    }
  }

  const handleDisconnect = async () => {
    if (!yunohostAccount) return
    setUnlinkingId('yunohost')
    setError('')
    try {
      const result = await authClient.unlinkAccount({ accountId: yunohostAccount.id })
      if (result.error) {
        setError(result.error.message || t('errors.disconnectFailed'))
        return
      }
      setAccounts((prev) => prev.filter((a) => a.providerId !== 'yunohost'))
    } catch {
      setError(t('errors.disconnectFailed'))
    } finally {
      setUnlinkingId(null)
    }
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
            <IconLink className="h-8 w-8 text-primary" />
            <div>
              <CardTitle as="h1">{t('title')}</CardTitle>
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

          {/* OIDC SSO row */}
          <div className="flex items-center justify-between rounded-lg border p-4">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-teal-100 p-2">
                <IconServer className="h-5 w-5 text-teal-600" />
              </div>
              <div>
                <p className="font-medium">{t('yunohost.label')}</p>
                <p className="text-sm text-muted-foreground">{t('yunohost.description')}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {yunohostAccount ? (
                <>
                  <Badge variant="secondary" className="text-green-700 bg-green-100">
                    {t('connected')}
                  </Badge>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDisconnect}
                    disabled={unlinkingId === 'yunohost'}
                  >
                    {unlinkingId === 'yunohost' ? (
                      <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <IconUnlink className="mr-2 h-4 w-4" />
                    )}
                    {t('disconnect')}
                  </Button>
                </>
              ) : (
                <Button size="sm" onClick={handleConnect} disabled={isLinking}>
                  {isLinking ? (
                    <IconLoader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <IconLink className="mr-2 h-4 w-4" />
                  )}
                  {t('connect')}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
