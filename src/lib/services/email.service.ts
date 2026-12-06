// ============================================================================
// EMAIL DELIVERY SERVICE (GOOGLE GMAIL SMTP)
// Dispatches OTP verification and recovery emails via Google SMTP (smtp.gmail.com)
// using Google App Password credentials.
// ============================================================================

import nodemailer from 'nodemailer'
import fs from 'fs'
import path from 'path'

interface SendEmailParams {
  to: string
  subject: string
  html: string
  text?: string
}

interface SendOtpParams {
  to: string
  otp: string
  type: 'signup' | 'recovery' | 'remove_password'
  name?: string
}

/**
 * Returns a configured Nodemailer transporter for Google SMTP
 */
function getSmtpTransporter() {
  let user =
    process.env.SMTP_USER?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GMAIL_USER?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GOOGLE_SMTP_USER?.trim().replace(/^["']|["']$/g, '')

  let pass =
    process.env.APP_PASSWORD?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GOOGLE_APP_PASSWORD?.trim().replace(/^["']|["']$/g, '') ||
    process.env.GMAIL_APP_PASSWORD?.trim().replace(/^["']|["']$/g, '') ||
    process.env.SMTP_PASS?.trim().replace(/^["']|["']$/g, '')

  // Fallback: If running in dev and server was not restarted after updating .env.local
  if (!pass) {
    try {
      const envPath = path.resolve(process.cwd(), '.env.local')
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8')
        const passMatch = content.match(/^(?:APP_PASSWORD|GOOGLE_APP_PASSWORD|GMAIL_APP_PASSWORD|SMTP_PASS)\s*=\s*(.+)$/m)
        if (passMatch) {
          pass = passMatch[1].trim().replace(/^["']|["']$/g, '')
        }
        const userMatch = content.match(/^(?:SMTP_USER|GMAIL_USER|GOOGLE_SMTP_USER)\s*=\s*(.+)$/m)
        if (userMatch) {
          user = userMatch[1].trim().replace(/^["']|["']$/g, '')
        }
      }
    } catch {
      // Ignore filesystem read errors in constrained environments
    }
  }

  user = user || 'narvasajohnpatrick@gmail.com'

  if (!pass) {
    const errorMsg =
      'APP_PASSWORD is not configured in environment variables (Vercel Env Vars or local .env.local). Please configure your 16-character Google App Password.'
    console.error('[EmailService]', errorMsg)
    throw new Error(errorMsg)
  }

  // Google App Passwords can be 16 characters either with or without spaces
  const cleanPass = pass.replace(/\s+/g, '')

  return {
    transporter: nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user,
        pass: cleanPass,
      },
    }),
    fromAddress: `"Hope, Inc. ERP" <${user}>`,
  }
}

/**
 * Low-level email dispatch via Google SMTP
 */
export async function sendEmail({ to, subject, html, text }: SendEmailParams): Promise<{
  success: boolean
  id?: string
  error?: string
}> {
  try {
    const { transporter, fromAddress } = getSmtpTransporter()

    const info = await transporter.sendMail({
      from: fromAddress,
      to: to.trim().toLowerCase(),
      subject,
      html,
      text: text || subject,
    })

    return { success: true, id: info.messageId }
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : 'Unknown error occurred while sending email via SMTP.'
    console.error('[EmailService] SMTP Dispatch Exception:', err)
    return { success: false, error: errorMsg }
  }
}

/**
 * Formats and delivers a 6-digit OTP code via Google SMTP
 */
export async function sendOtpEmail({ to, otp, type, name }: SendOtpParams): Promise<{
  success: boolean
  id?: string
  error?: string
}> {
  const isSignup = type === 'signup'
  const isRemovePw = type === 'remove_password'
  const actionTitle = isSignup
    ? 'Verify Your Account Email'
    : isRemovePw
    ? 'Verify Password Removal'
    : 'Reset Your Password'
  const actionLead = isSignup
    ? 'Thank you for registering for the Hope, Inc. ERP portal. Please use the one-time verification code below to confirm your email and submit your account for administrator approval.'
    : isRemovePw
    ? 'We received a request to remove the password credential from your Hope, Inc. ERP account (leaving Google OAuth as your sign-in method). Enter the 6-digit verification code below to confirm.'
    : 'We received a request to reset the password for your Hope, Inc. ERP account. Please enter the one-time verification code below to proceed.'

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${actionTitle}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #FAF7F0; color: #1C2A1E; margin: 0; padding: 24px; }
    .card { max-width: 500px; margin: 0 auto; background-color: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 12px; padding: 32px; box-shadow: 0 2px 8px rgba(31,91,52,0.08); }
    .header { text-align: center; margin-bottom: 24px; }
    .title { color: #1F5B34; font-size: 20px; font-weight: 800; margin: 0 0 4px; }
    .subtitle { color: #6B7280; font-size: 13px; margin: 0; }
    .greeting { font-size: 14px; margin-bottom: 12px; }
    .text { font-size: 13px; line-height: 1.6; color: #374151; margin-bottom: 24px; }
    .otp-box { text-align: center; background-color: #FAF7F0; border: 2px dashed #3F7D4E; border-radius: 8px; padding: 20px; margin: 24px 0; }
    .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #1F5B34; margin: 0; }
    .otp-expiry { font-size: 11px; color: #6B7280; margin-top: 8px; }
    .warning { font-size: 11px; color: #7A2131; margin-top: 20px; padding: 10px; background-color: #FDF2F2; border-radius: 6px; }
    .footer { text-align: center; margin-top: 32px; font-size: 11px; color: #9CA3AF; border-top: 1px solid #F3F4F6; padding-top: 16px; }
  </style>
</head>
<body>
  <div class="card">
    <div class="header">
      <div class="title">Hope, Inc. ERP</div>
      <div class="subtitle">${actionTitle}</div>
    </div>
    <div class="greeting">Hello${name ? ` ${name}` : ''},</div>
    <div class="text">${actionLead}</div>
    <div class="otp-box">
      <div class="otp-code">${otp}</div>
      <div class="otp-expiry">This 6-digit code will expire in 10 minutes.</div>
    </div>
    <div class="warning">
      <strong>Security notice:</strong> If you did not initiate this request on Hope, Inc. ERP, please disregard this email or notify your system administrator immediately.
    </div>
    <div class="footer">
      Hope, Inc. Enterprise Resource Planning Portal &bull; RA 10173 Protected
    </div>
  </div>
</body>
</html>
  `

  const text = `Hope, Inc. ERP - ${actionTitle}\n\nYour 6-digit verification code is: ${otp}\n\nThis code will expire in 10 minutes. If you did not request this, please ignore this email.`

  return sendEmail({
    to,
    subject: `Hope, Inc. ERP — ${otp} is your ${isSignup ? 'verification' : isRemovePw ? 'password removal' : 'reset'} code`,
    html,
    text,
  })
}
