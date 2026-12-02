import nodemailer from 'nodemailer'
import { config } from '../config.js'

let transporter = null

export function isMailConfigured() {
  return Boolean(config.smtpEmail && config.smtpPassword)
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
      auth: {
        user: config.smtpEmail,
        pass: config.smtpPassword,
      },
    })
  }

  return transporter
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

function buildEmailVerificationEmail({ verificationUrl, name }) {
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
                <h1 style="margin:8px 0 0;font-size:22px;line-height:1.3;color:#ffffff;">Verify your email address</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 16px;font-size:16px;line-height:1.6;">Hi${greetingName ? ` ${greetingName}` : ''},</p>
                <p style="margin:0 0 16px;font-size:15px;line-height:1.7;color:#3d4a63;">
                  Thanks for creating a ProAzure Academy account. Please confirm this is your email address
                  to activate your account.
                </p>
                <p style="margin:0 0 20px;text-align:center;">
                  <a href="${safeUrl}" style="display:inline-block;background:#102B50;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:14px 28px;border-radius:10px;">Verify my email</a>
                </p>
                <p style="margin:0 0 24px;font-size:14px;line-height:1.7;color:#3d4a63;">
                  If you did not create this account, you can safely ignore this email.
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
    'Thanks for creating a ProAzure Academy account. Please confirm this is your email address to activate your account.',
    '',
    `Verify my email: ${verificationUrl}`,
    '',
    'If you did not create this account, you can safely ignore this email.',
    '',
    'ProAzure Academy',
  ].join('\n')

  return { html, text }
}

export async function sendEmailVerificationEmail({ to, verificationUrl, name }) {
  const { html, text } = buildEmailVerificationEmail({ verificationUrl, name })

  await getTransporter().sendMail({
    from: `"ProAzure Academy" <${config.smtpEmail}>`,
    to,
    subject: 'Verify your email address — ProAzure Academy',
    text,
    html,
    headers: {
      'X-Entity-Ref-ID': `email-verification-${Date.now()}`,
    },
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
