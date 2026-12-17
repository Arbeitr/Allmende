import * as Sentry from '@sentry/nextjs'

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi

const maskEmails = (value: string) => value.replace(EMAIL, '[email]')

/** Strips personal data (user, cookies, headers, query strings, breadcrumbs, emails in messages) before events leave the server. */
export function scrubEvent<T extends Sentry.ErrorEvent>(event: T): T {
  delete event.user
  delete event.server_name
  delete event.breadcrumbs
  if (event.message) event.message = maskEmails(event.message)
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = maskEmails(exception.value)
  }
  if (event.request) {
    delete event.request.cookies
    delete event.request.headers
    delete event.request.data
    if (event.request.url) event.request.url = event.request.url.split('?')[0]
    delete event.request.query_string
  }
  return event
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return

  const dsn = process.env.GLITCHTIP_DSN
  if (!dsn) return

  Sentry.init({
    dsn,
    environment: process.env.NODE_ENV,
    release: process.env.APP_VERSION,
    // GlitchTip is used for error tracking only
    tracesSampleRate: 0,
    beforeSend: scrubEvent,
  })
}

export const onRequestError = Sentry.captureRequestError
