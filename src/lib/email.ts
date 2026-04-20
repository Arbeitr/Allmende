import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const FROM_ADDRESS = process.env.EMAIL_FROM_ADDRESS || 'Brand Platform <noreply@brand-platform.com>'

/**
 * Send an email via Resend. No-ops gracefully if RESEND_API_KEY is not set.
 */
async function send(opts: { to: string | string[]; subject: string; html: string }): Promise<void> {
  if (!resend) {
    console.warn('[Email] RESEND_API_KEY not set — skipping email:', opts.subject)
    return
  }

  const { error } = await resend.emails.send({
    from: FROM_ADDRESS,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  })

  if (error) {
    console.error('[Email] Failed to send:', error)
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
// Emergency credentials email
// ============================================================================

export async function sendEmergencyCredentialsEmail(
  email: string,
  token: string,
  backupCodes: string[],
): Promise<void> {
  const codesHtml = backupCodes
    .map((code) => `<code style="font-size: 14px; letter-spacing: 2px;">${escapeHtml(code)}</code>`)
    .join('<br/>')

  await send({
    to: email,
    subject: '⚠️ Your emergency access credentials — Brand Platform',
    html: `
      <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
        <h2>Emergency Access Credentials</h2>
        <p>Your emergency credentials have been generated. <strong>Save these securely</strong> — they allow WordPress login when Brand Platform is unavailable.</p>

        <h3>Emergency Token</h3>
        <p style="background: #f5f5f5; padding: 12px; border-radius: 4px; word-break: break-all; font-size: 12px; font-family: monospace;">
          ${escapeHtml(token)}
        </p>

        <h3>Backup Codes (one-time use)</h3>
        <div style="background: #f5f5f5; padding: 12px; border-radius: 4px; line-height: 2;">
          ${codesHtml}
        </div>

        <p style="color: #c00; font-size: 13px; margin-top: 16px;">
          ⚠️ Store these in a password manager. They cannot be retrieved again.
        </p>
      </div>
    `,
  })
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
