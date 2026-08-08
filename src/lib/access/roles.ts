import type { User } from '@/payload-types'

type MaybeUser = User | null | undefined

export const isSuperAdmin = (user: MaybeUser): boolean => user?.role === 'admin'

export const isSubAdminOrAbove = (user: MaybeUser): boolean =>
  user?.role === 'admin' || user?.role === 'sub-admin'

export const isCreatorOrAbove = (user: MaybeUser): boolean =>
  user?.role === 'admin' || user?.role === 'sub-admin' || user?.role === 'creator'
