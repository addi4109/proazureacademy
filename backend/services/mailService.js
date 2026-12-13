import nodemailer from 'nodemailer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { config } from '../config.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const VERIFICATION_LOGO_PATH = path.resolve(__dirname, '..', 'assets', 'proazure-logo.png')

function hasVerificationLogo() {
  try {
    return fs.existsSync(VERIFICATION_LOGO_PATH)
  } catch {
    return false
  }
}

let transporter = null
let verificationTransporter = null
let supportTransporter = null

export function isMailConfigured() {
  return Boolean(config.smtpEmail && config.smtpPassword)
}

export function isVerificationMailConfigured() {
  return Boolean(config.smtpVerificationEmail && config.smtpVerificationPassword)
}

export function isSupportMailConfigured() {
  return Boolean(config.smtpSupportEmail && config.smtpSupportPassword)
}

function getTransporter() {
  if (!isMailConfigured()) {
    const error = new Error('Email delivery is not configured.')
    error.code = 'mail_not_configured'
    throw error
  }

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      // Keep SMTP connections open between messages. Opening a fresh TCP+TLS
      // session per email costs seconds, which the login OTP waits on.
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
      auth: {
        user: config.smtpEmail,
        pass: config.smtpPassword,
      },
    })
  }

  return transporter
}

function getSupportTransporter() {
  if (!isSupportMailConfigured()) return getTransporter()

  if (!supportTransporter) {
    supportTransporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
      auth: {
        user: config.smtpSupportEmail,
        pass: config.smtpSupportPassword,
      },
    })
  }

  return supportTransporter
}

function getVerificationTransporter() {
  if (!isVerificationMailConfigured()) {
    const error = new Error('Verification email delivery is not configured.')
    error.code = 'mail_not_configured'
    throw error
  }

  if (!verificationTransporter) {
    verificationTransporter = nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      secure: config.smtpPort === 465,
      // Keep SMTP connections open between messages. Opening a fresh TCP+TLS
      // session per email costs seconds, which the login OTP waits on.
      pool: true,
      maxConnections: 3,
      maxMessages: 50,
      auth: {
        user: config.smtpVerificationEmail,
        pass: config.smtpVerificationPassword,
      },
    })
  }

  return verificationTransporter
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function buildResetEmail({ resetUrl, name }) {
  const greetingName = escapeHtml(name).trim()
  const safeUrl = escapeHtml(resetUrl)
  const minutes = Math.round(config.passwordResetTtlMs / 60_000)

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f6fb;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2a44;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(16,43,80,0.12);">
            <tr>
              <td style="background:#102B50;padding:28px 32px;">
                <p style="margin:0;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#9fc0ea;">ProAzure Academy</p>
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Password reset request</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Hi${greetingName ? ` ${greetingName}` : ''},</p>
                <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#3d4a63;">
                  We received a request to reset the password for your ProAzure Academy account.
                  Click the button below to choose a new password.
                </p>
                <p style="margin:0 0 28px;text-align:center;">
                  <a href="${safeUrl}" style="display:inline-block;background:#102B50;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:10px;">Reset my password</a>
                </p>
                <p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#3d4a63;">
                  This link expires in ${minutes} minutes and can be used only once.
                </p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.7;color:#3d4a63;">
                  If you did not request a password reset, you can safely ignore this email.
                  Your password will not change.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#7b879c;word-break:break-all;">
                  If the button does not work, paste this address into your browser:<br />
                  <a href="${safeUrl}" style="color:#2d6cdf;">${safeUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#f7f9fc;border-top:1px solid #e6ebf4;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#7b879c;">
                  ProAzure Academy · This is an automated message, please do not reply.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = [
    `Hi${greetingName ? ` ${greetingName}` : ''},`,
    '',
    'We received a request to reset the password for your ProAzure Academy account.',
    `Open this link to choose a new password (expires in ${minutes} minutes, single use):`,
    resetUrl,
    '',
    'If you did not request a password reset, you can safely ignore this email.',
    '',
    'ProAzure Academy',
  ].join('\n')

  return { html, text }
}

export async function sendEmail({ to, subject, text, html }) {
  await getTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpEmail}>`,
    to,
    subject,
    text,
    html,
  })
}

// Support-ticket mail uses its own mailbox when configured, and falls back to
// the general SMTP account so ticket notifications never stop working.
export async function sendSupportEmail({ to, subject, text, html }) {
  const fromEmail = isSupportMailConfigured() ? config.smtpSupportEmail : config.smtpEmail
  await getSupportTransporter().sendMail({
    from: `"ProAzure Academy Support" <${fromEmail}>`,
    to,
    subject,
    text,
    html,
  })
}

export async function sendPasswordResetEmail({ to, resetUrl, name }) {
  const { html, text } = buildResetEmail({ resetUrl, name })

  await getTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpEmail}>`,
    to,
    subject: 'Reset your ProAzure Academy password',
    text,
    html,
    headers: {
      'X-Entity-Ref-ID': `password-reset-${Date.now()}`,
    },
  })
}

const OTP_TTL_MS = 5 * 60 * 1000

function buildOtpEmail({ otp, name }) {
  const greetingName = escapeHtml(name).trim()
  const safeOtp = escapeHtml(otp)
  const minutes = Math.round(OTP_TTL_MS / 60_000)

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f6fb;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2a44;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(16,43,80,0.12);">
            <tr>
              <td style="background:#102B50;padding:28px 32px;">
                <p style="margin:0;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#9fc0ea;">ProAzure Academy</p>
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Your password reset code</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Hi${greetingName ? ` ${greetingName}` : ''},</p>
                <p style="margin:0 0 24px;font-size:15px;line-height:1.7;color:#3d4a63;">
                  Use the code below to reset your ProAzure Academy password. It expires in ${minutes} minutes.
                </p>
                <p style="margin:0 0 28px;text-align:center;font-size:32px;letter-spacing:0.35em;font-weight:700;color:#102B50;">
                  ${safeOtp}
                </p>
                <p style="margin:0 0 12px;font-size:14px;line-height:1.7;color:#3d4a63;">
                  If you did not request a password reset, you can safely ignore this email.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#f7f9fc;border-top:1px solid #e6ebf4;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#7b879c;">
                  ProAzure Academy · This is an automated message, please do not reply.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = [
    `Hi${greetingName ? ` ${greetingName}` : ''},`,
    '',
    'Use this code to reset your ProAzure Academy password (expires in ' + minutes + ' minutes):',
    otp,
    '',
    'If you did not request a password reset, ignore this email.',
    '',
    'ProAzure Academy',
  ].join('\n')

  return { html, text }
}

export async function sendPasswordResetOtpEmail({ to, otp, name }) {
  const { html, text } = buildOtpEmail({ otp, name })
  await getTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpEmail}>`,
    to,
    subject: 'Your ProAzure Academy password reset code',
    text,
    html,
    headers: {
      'X-Entity-Ref-ID': `password-reset-otp-${Date.now()}`,
    },
  })
}

const LOGIN_OTP_TTL_MS = 5 * 60 * 1000

function buildLoginOtpEmail({ otp, name }) {
  const greetingName = escapeHtml(name).trim()
  const safeOtp = escapeHtml(otp)
  const minutes = Math.round(LOGIN_OTP_TTL_MS / 60_000)
  const year = new Date().getFullYear()

  // The brand mark has dark lettering, so it sits on the light header rather
  // than the navy banner used by the older templates.
  const brandMark = ''

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Your ProAzure Academy verification code</title>
  </head>
  <body style="margin:0;padding:0;background:#eef3f9;">
    <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:transparent;font-size:1px;line-height:1px;">
      Your ProAzure Academy verification code is ${safeOtp}. It expires in ${minutes} minutes.
    </div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#eef3f9;">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border:1px solid #e3ebf5;border-radius:20px;overflow:hidden;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
            <tr>
              <td style="height:6px;background:#1769aa;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:34px 40px 0;">
                ${brandMark}
                <p style="margin:26px 0 8px;font-size:11px;font-weight:700;letter-spacing:0.2em;text-transform:uppercase;color:#1769aa;">
                  Secure sign-in
                </p>
                <h1 style="margin:0;font-size:26px;line-height:1.3;font-weight:600;letter-spacing:-0.01em;color:#0b2440;">
                  Verify it&rsquo;s you
                </h1>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 40px 0;">
                <p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:#1c2b41;">
                  Hi${greetingName ? ` ${greetingName}` : ''},
                </p>
                <p style="margin:0;font-size:15px;line-height:1.7;color:#4b5a73;">
                  We received a request to sign in to your ProAzure Academy account. Enter the verification code below to continue.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 40px 0;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;background:#f5f9fe;border:1px solid #d9e6f4;border-radius:16px;">
                  <tr>
                    <td align="center" style="padding:30px 24px 26px;">
                      <p style="margin:0 0 14px;font-size:11px;font-weight:700;letter-spacing:0.18em;text-transform:uppercase;color:#7c8ba3;">
                        Your verification code
                      </p>
                      <p style="margin:0;font-family:Consolas,'Courier New',Courier,monospace;font-size:38px;line-height:1.1;font-weight:700;letter-spacing:0.22em;color:#0b2440;">
                        ${safeOtp}
                      </p>
                      <p style="margin:16px 0 0;font-size:13px;line-height:1.5;color:#7c8ba3;">
                        Expires in ${minutes} minutes &middot; single use
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px 40px 0;">
                <p style="margin:0;font-size:14px;line-height:1.7;color:#4b5a73;">
                  If you didn&rsquo;t try to sign in, you can safely ignore this email &mdash; your password is still secure.
                  For extra peace of mind, we recommend changing it.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 40px 30px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-top:1px solid #edf2f9;">
                  <tr>
                    <td style="padding-top:20px;font-size:12px;line-height:1.6;color:#8a97ab;">
                      Need help? Contact
                      <a href="mailto:proazureacademy@gmail.com" style="color:#1769aa;text-decoration:none;">proazureacademy@gmail.com</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="background:#f7fafd;border-top:1px solid #edf2f9;padding:22px 40px;">
                <p style="margin:0;font-size:12px;line-height:1.7;color:#8a97ab;">
                  ProAzure Academy &middot; Automated security message, please do not reply.<br />
                  &copy; ${year} ProAzure Academy. All rights reserved.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = [
    `Hi${greetingName ? ` ${greetingName}` : ''},`,
    '',
    'We received a request to sign in to your ProAzure Academy account.',
    `Your verification code (expires in ${minutes} minutes, single use):`,
    '',
    `    ${otp}`,
    '',
    "If you didn't try to sign in, you can safely ignore this email - your password is still secure.",
    '',
    'ProAzure Academy',
  ].join('\n')

  return { html, text }
}

export async function sendLoginOtpEmail({ to, otp, name }) {
  const { html, text } = buildLoginOtpEmail({ otp, name })

  await getTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpEmail}>`,
    to,
    subject: 'Your ProAzure Academy login verification code',
    text,
    html,
    headers: {
      'X-Entity-Ref-ID': `login-otp-${Date.now()}`,
    },
  })
}

function buildVerificationEmail({ verificationUrl, name }) {
  const greetingName = escapeHtml(name).trim()
  const safeUrl = escapeHtml(verificationUrl)

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#f4f6fb;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1f2a44;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 12px 32px rgba(16,43,80,0.12);">
            <tr>
              <td style="background:#102B50;padding:28px 32px;">
                <p style="margin:0;font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#9fc0ea;">ProAzure Academy</p>
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Email Verification</h1>
                <p style="margin:8px 0 0;font-size:14px;color:#cfe0f7;">Securely confirm your ProAzure Academy account.</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Hi${greetingName ? ` ${greetingName}` : ''},</p>
                <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#3d4a63;">
                  Thank you for registering with ProAzure Academy. Verify your email address to activate your account.
                </p>
                <p style="margin:0 0 28px;text-align:center;">
                  <a href="${safeUrl}" style="display:inline-block;background:#102B50;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:10px;">Verify my email</a>
                </p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.7;color:#3d4a63;">
                  If you did not create an account, you can safely ignore this email.
                </p>
                <p style="margin:0;font-size:12px;line-height:1.6;color:#7b879c;word-break:break-all;">
                  If the button does not work, paste this address into your browser:<br />
                  <a href="${safeUrl}" style="color:#2d6cdf;">${safeUrl}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background:#f7f9fc;border-top:1px solid #e6ebf4;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#7b879c;">
                  ProAzure Academy · This is an automated message, please do not reply.
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = [
    `Hi${greetingName ? ` ${greetingName}` : ''},`,
    '',
    'Welcome to ProAzure Academy. Please confirm your email address to activate your account.',
    'Open this link to verify your email:',
    verificationUrl,
    '',
    'If you did not create an account, you can safely ignore this email.',
    '',
    'ProAzure Academy',
  ].join('\n')

  return { html, text }
}

export async function sendEmailVerificationEmail({ to, verificationUrl, name }) {
  const { html, text } = buildVerificationEmail({ verificationUrl, name })

  await getVerificationTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpVerificationEmail}>`,
    to,
    subject: 'Verify your ProAzure Academy email address',
    text,
    html,
    headers: {
      'X-Entity-Ref-ID': `email-verification-${Date.now()}`,
    },
  })
}
