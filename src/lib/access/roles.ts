import type { User } from '@/payload-types'

// Structural so better-auth session users work too; type-only import keeps this client-safe.
type MaybeUser = { role?: User['role'] | string | null } | null | undefined

export const isSuperAdmin = (user: MaybeUser): boolean => user?.role === 'admin'

export const isSubAdminOrAbove = (user: MaybeUser): boolean =>
  user?.role === 'admin' || user?.role === 'sub-admin'

export const isCreatorOrAbove = (user: MaybeUser): boolean =>
  user?.role === 'admin' || user?.role === 'sub-admin' || user?.role === 'creator'

export const isMissingWordPressSsoTwoFactor = (user: {
  role?: string | null
  twoFactorEnabled?: boolean | null
}): boolean => isCreatorOrAbove(user) && !user.twoFactorEnabled
