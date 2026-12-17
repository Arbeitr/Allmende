import type { User } from '@/payload-types'

type PayloadRole = NonNullable<User['role']>

const BRIDGE_ROLES: readonly PayloadRole[] = ['admin', 'sub-admin', 'creator', 'viewer']

/**
 * Map a better-auth role to the Payload `users.role` value.
 * Unknown roles and the transient `yunohost_setup` role fall back to `viewer`.
 */
export function mapBridgeRole(betterAuthRole: string | null | undefined): PayloadRole {
  return BRIDGE_ROLES.find((role) => role === betterAuthRole) ?? 'viewer'
}
