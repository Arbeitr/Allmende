import { Resend } from 'resend'

import { createLogger } from '@/lib/logger'

const log = createLogger('email')

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'Brand Platform <noreply@brand-platform.com>'

/**
 * Send an email via Resend. No-ops gracefully if RESEND_API_KEY is not set.
 */
async function send(opts: { to: string | string[]; subject: string; html: string }): Promise<void> {
  if (!resend) {
    log.warn({ detail: opts.subject }, 'RESEND_API_KEY not set — skipping email')
    return
  }

  const { error } = await resend.emails.send({
    from: FROM_ADDRESS,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  })

  if (error) {
    log.error({ err: error }, 'Failed to send')
    throw new Error(`Email send failed: ${error.message}`)
  }
}

// ============================================================================
// Auth emails
// ============================================================================

export async function sendVerificationEmail(email: string, url: string): Promise<void> {
  await send({
    to: email,
    subject: 'Verify your email — Brand Platform',
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>Verify your email address</h2>
        <p>Click the button below to verify your email and activate your Brand Platform account.</p>
        <p style="margin: 24px 0;">
          <a href="${escapeHtml(url)}" style="background: #000; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
            Verify Email
          </a>
        </p>
        <p style="color: #666; font-size: 13px;">
          If you didn't create an account, you can safely ignore this email.
        </p>
      </div>
    `,
  })
}

export async function sendPasswordResetEmail(email: string, url: string): Promise<void> {
  await send({
    to: email,
    subject: 'Reset your password — Brand Platform',
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>Reset your password</h2>
        <p>You requested a password reset. Click the button below to choose a new password.</p>
        <p style="margin: 24px 0;">
          <a href="${escapeHtml(url)}" style="background: #000; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p style="color: #666; font-size: 13px;">
          If you didn't request this, you can safely ignore this email. The link expires in 1 hour.
        </p>
      </div>
    `,
  })
}

// ============================================================================
// Emergency credentials email — notification only, codes are NEVER sent in email
// ============================================================================

/**
 * Send a notification-only email when emergency credentials are regenerated.
 *
 * The actual credentials (token + backup codes) are NEVER included in the email.
 * They are shown once in the UI and must be saved by the user at that time.
 * This prevents credential theft via email account compromise.
 *
 * Bilingual: English + German in the same email.
 */
export async function sendEmergencyCredentialsNotificationEmail(email: string): Promise<void> {
  await send({
    to: email,
    subject: '⚠️ Emergency access credentials updated — Brand Platform',
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">

        <!-- English -->
        <h2 style="margin-top: 0;">Emergency Access Credentials Updated</h2>
        <p>Your emergency access credentials for WordPress have been regenerated.</p>
        <p>The new credentials were displayed to you once on-screen when you requested them.
           If you did not save them at that time, please generate new ones from your
           <a href="${escapeHtml(process.env.NEXT_PUBLIC_SERVER_URL || '')}/settings">account settings</a>.</p>
        <p style="color: #c00; font-size: 13px;">
          ⚠️ For security reasons, credentials are never included in emails. If you did not
          initiate this change, please contact your administrator immediately.
        </p>

        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 28px 0;" />

        <!-- German -->
        <h2>Notfallzugangsdaten aktualisiert</h2>
        <p>Deine Notfallzugangsdaten für WordPress wurden neu generiert.</p>
        <p>Die neuen Zugangsdaten wurden dir einmalig auf dem Bildschirm angezeigt,
           als du sie angefordert hast. Falls du sie damals nicht gespeichert hast,
           generiere bitte neue Zugangsdaten in deinen
           <a href="${escapeHtml(process.env.NEXT_PUBLIC_SERVER_URL || '')}/settings">Kontoeinstellungen</a>.</p>
        <p style="color: #c00; font-size: 13px;">
          ⚠️ Aus Sicherheitsgründen werden Zugangsdaten nie per E-Mail übermittelt. Falls du
          diese Änderung nicht veranlasst hast, wende dich bitte sofort an deinen Administrator.
        </p>

      </div>
    `,
  })
}

/**
 * @deprecated Use sendEmergencyCredentialsNotificationEmail instead.
 * Kept for backward compatibility — do not add codes back to email.
 */
export async function sendEmergencyCredentialsEmail(
  email: string,
  _token: string,
  _backupCodes: string[],
): Promise<void> {
  return sendEmergencyCredentialsNotificationEmail(email)
}

// ============================================================================
// Admin alerts
// ============================================================================

export async function sendAdminAlertEmail(
  adminEmails: string[],
  alert: {
    type: string
    email: string
    message: string
    sourceIP: string
    eventCount: number
  },
): Promise<void> {
  if (adminEmails.length === 0) return

  await send({
    to: adminEmails,
    subject: `🚨 Security Alert: ${alert.type} — Brand Platform`,
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2 style="color: #c00;">Security Alert</h2>
        <table style="border-collapse: collapse; width: 100%; font-size: 14px;">
          <tr><td style="padding: 4px 8px; font-weight: bold;">Type</td><td style="padding: 4px 8px;">${escapeHtml(alert.type)}</td></tr>
          <tr><td style="padding: 4px 8px; font-weight: bold;">User</td><td style="padding: 4px 8px;">${escapeHtml(alert.email)}</td></tr>
          <tr><td style="padding: 4px 8px; font-weight: bold;">Source IP</td><td style="padding: 4px 8px;">${escapeHtml(alert.sourceIP)}</td></tr>
          <tr><td style="padding: 4px 8px; font-weight: bold;">Events</td><td style="padding: 4px 8px;">${alert.eventCount}</td></tr>
        </table>
        <p style="margin-top: 12px;">${escapeHtml(alert.message)}</p>
        <p style="color: #666; font-size: 12px;">Review the SSO Audit Log in the admin panel for full details.</p>
      </div>
    `,
  })
}

// ============================================================================
// Invitations
// ============================================================================

export async function sendInvitationEmail(
  email: string,
  inviteUrl: string,
  inviterName: string,
): Promise<void> {
  await send({
    to: email,
    subject: "You're invited to Brand Platform",
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>You've been invited!</h2>
        <p><strong>${escapeHtml(inviterName)}</strong> has invited you to join Brand Platform.</p>
        <p style="margin: 24px 0;">
          <a href="${escapeHtml(inviteUrl)}" style="background: #000; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
            Accept Invitation
          </a>
        </p>
        <p style="color: #666; font-size: 13px;">
          This invitation expires in 7 days. If you didn't expect this, you can safely ignore it.
        </p>
      </div>
    `,
  })
}

/**
 * Send SSO (OIDC) invitation email with 2-step setup instructions
 *
 * Step 1: Set up Pocket-ID account with passkey (required)
 * Step 2: Log in to Brand Platform via OIDC single sign-on
 */
export async function sendYunohostInvitationEmail(
  email: string,
  firstName: string,
  pocketIdUrl: string,
  setupToken: string,
  brandPlatformUrl: string,
  invitationToken: string,
  inviterName: string,
): Promise<void> {
  const pocketIdSetupUrl = `${pocketIdUrl}/lc/${setupToken}?redirect=%2Fsettings`
  const brandPlatformLoginUrl = `${brandPlatformUrl}/login?auto_yunohost=1&invitation=${invitationToken}`

  await send({
    to: email,
    subject: "You're invited to Brand Platform (Single Sign-On)",
    html: `
      <div style="font-family: sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
        <h2>You've been invited!</h2>
        <p>Hi ${escapeHtml(firstName)},</p>
        <p><strong>${escapeHtml(inviterName)}</strong> has invited you to join Brand Platform.</p>
        <p>Your account will use single sign-on with passkeys (hardware keys or device biometrics).</p>

        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 28px 0;" />

        <h3>Step 1: Set up your Pocket-ID account</h3>
        <p>First, activate your Pocket-ID account and add a passkey:</p>
        <p style="margin: 16px 0;">
          <a href="${escapeHtml(pocketIdSetupUrl)}" style="background: #000; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
            Set up Pocket-ID Account
          </a>
        </p>
        <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 12px; border-radius: 6px; margin: 16px 0;">
          <strong>⚠️ Important:</strong> You must add a passkey in Pocket-ID settings before proceeding.
          Without a passkey, you will be locked out of your account.
        </div>
        <p style="color: #666; font-size: 13px;">
          After clicking the link above, you'll be logged into Pocket-ID and redirected to settings.
          Add a passkey using a hardware security key (YubiKey, etc.) or your device's biometric authentication.
        </p>

        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 28px 0;" />

        <h3>Step 2: Log in to Brand Platform</h3>
        <p>After adding your passkey, click below to access Brand Platform:</p>
        <p style="margin: 16px 0;">
          <a href="${escapeHtml(brandPlatformLoginUrl)}" style="background: #000; color: #fff; padding: 12px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">
            Log in to Brand Platform
          </a>
        </p>
        <p style="color: #666; font-size: 13px;">
          You'll be asked to authenticate with your passkey and set up two-factor authentication (TOTP).
        </p>

        <hr style="border: none; border-top: 1px solid #e0e0e0; margin: 28px 0;" />

        <p style="color: #666; font-size: 12px;">
          This invitation expires in 7 days. If you didn't expect this, you can safely ignore it.
        </p>
      </div>
    `,
  })
}

// ============================================================================
// Helpers
// ============================================================================

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
