import { timingSafeEqual } from 'node:crypto'

/** True if the request carries `Authorization: Bearer <METRICS_TOKEN>`. False when no token is configured. */
export function hasObservabilityToken(request: Request): boolean {
  const expected = process.env.METRICS_TOKEN
  if (!expected) return false
  const header = request.headers.get('authorization') ?? ''
  const provided = header.startsWith('Bearer ') ? header.slice(7) : ''
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}
