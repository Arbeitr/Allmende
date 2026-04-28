import './load-env'
import { Resend } from 'resend'

const API_KEY = process.env.RESEND_API_KEY
const FROM = process.env.EMAIL_FROM_ADDRESS || 'Brand Platform <noreply@brand-platform.com>'

async function main() {
  const to = process.argv[2]

  if (!to) {
    console.error('Usage: pnpm test:email <recipient@example.com>')
    process.exit(1)
  }

  if (!API_KEY) {
    console.error('RESEND_API_KEY is not set in .env.local')
    process.exit(1)
  }

  console.log(`Sending test email to ${to} from ${FROM}...`)

  const resend = new Resend(API_KEY)

  const { data, error } = await resend.emails.send({
    from: FROM,
    to,
    subject: 'Brand Platform — Test Email',
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 480px; margin: 0 auto; padding: 32px;">
        <h2 style="margin-bottom: 16px;">Email Integration Working</h2>
        <p style="color: #555; line-height: 1.6;">
          This is a test email from your Brand Platform instance.
          If you're reading this, Resend is configured correctly.
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 24px 0;" />
        <p style="color: #999; font-size: 12px;">
          Sent at ${new Date().toISOString()}<br/>
          From: ${FROM}
        </p>
      </div>
    `,
  })

  if (error) {
    console.error('Failed:', error)
    process.exit(1)
  }

  console.log('Sent successfully! ID:', data?.id)
}

main()
