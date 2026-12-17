import crypto from 'crypto'

export const INVITATION_TOKEN_LENGTH = 64

export function hashInvitationToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex')
}

/** The raw token is only ever sent to the invitee; the database stores the hash. */
export function generateInvitationToken(): { token: string; tokenHash: string } {
  const token = crypto.randomBytes(32).toString('hex')
  return { token, tokenHash: hashInvitationToken(token) }
}
