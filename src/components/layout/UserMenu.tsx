'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import {
  IconKey,
  IconLink,
  IconLock,
  IconLogin,
  IconLogout,
  IconPalette,
  IconSettings,
  IconShieldLock,
  IconTool,
  IconUser,
} from '@tabler/icons-react'
import { useSession, signOut } from '@/lib/auth-client'
import { usePlatformSettings } from '@/components/PlatformSettingsProvider'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarImage, AvatarFallback, getAvatarUrl } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function UserMenu() {
  const { data: session, isPending } = useSession()
  const router = useRouter()
  const t = useTranslations('common')
  const { yunohostSsoEnabled } = usePlatformSettings()

  const handleSignOut = async () => {
    await signOut()
    router.push('/')
    router.refresh()
  }

  // Loading state - show a subtle placeholder
  if (isPending) {
    return (
      <Button variant="ghost" size="icon" className="h-9 w-9" disabled>
        <IconUser className="h-4 w-4 animate-pulse" />
      </Button>
    )
  }

  // Not logged in - show login button
  if (!session?.user) {
    return (
      <Button variant="ghost" size="sm" asChild>
        <Link href="/login" className="flex items-center gap-2">
          <IconLogin className="h-4 w-4" />
          <span className="hidden sm:inline">{t('login')}</span>
        </Link>
      </Button>
    )
  }

  // Logged in - show avatar dropdown
  const user = session.user
  const userName = user.name || user.email?.split('@')[0] || 'User'
  const avatarUrl = getAvatarUrl(userName)
  // Check if user is admin (role might be on user object from Payload)
  const isAdmin =
    (user as { role?: string }).role === 'admin' || (user as { role?: string }).role === 'sub-admin'

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="relative h-9 w-9 rounded-full p-0">
          <Avatar className="h-9 w-9">
            <AvatarImage src={avatarUrl} alt={userName} />
            <AvatarFallback>{userName.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-56" align="end" forceMount>
        <DropdownMenuLabel className="font-normal">
          <div className="flex flex-col space-y-1">
            <p className="text-sm font-medium leading-none">{userName}</p>
            {user.email && (
              <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
            )}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/my-creations" className="flex w-full cursor-pointer items-center">
            <IconPalette className="mr-2 h-4 w-4" />
            {t('myCreations')}
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/dashboard" className="flex w-full cursor-pointer items-center">
              <IconSettings className="mr-2 h-4 w-4" />
              {t('dashboard')}
            </Link>
          </DropdownMenuItem>
        )}
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin" className="flex w-full cursor-pointer items-center">
              <IconTool className="mr-2 h-4 w-4" />
              {t('adminPanel')}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings/password" className="flex w-full cursor-pointer items-center">
            <IconLock className="mr-2 h-4 w-4" />
            {t('changePassword')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings/two-factor" className="flex w-full cursor-pointer items-center">
            <IconShieldLock className="mr-2 h-4 w-4" />
            {t('twoFactorAuth')}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link
            href="/settings/emergency-access"
            className="flex w-full cursor-pointer items-center"
          >
            <IconKey className="mr-2 h-4 w-4" />
            {t('emergencyAccess')}
          </Link>
        </DropdownMenuItem>
        {yunohostSsoEnabled && (
          <DropdownMenuItem asChild>
            <Link
              href="/settings/connected-accounts"
              className="flex w-full cursor-pointer items-center"
            >
              <IconLink className="mr-2 h-4 w-4" />
              {t('connectedAccounts')}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={handleSignOut}
          className="cursor-pointer text-destructive focus:text-destructive"
        >
          <IconLogout className="mr-2 h-4 w-4" />
          {t('logout')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
