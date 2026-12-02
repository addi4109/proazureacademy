import { config } from '../config.js'
import { generateEmailVerificationLink } from '../lib/firebaseAdmin.js'
import { sendEmailVerificationEmail } from '../services/mailService.js'

export async function sendVerificationEmail(req, res) {
  const email = String(req.firebaseUser?.email || '').trim().toLowerCase()

  if (!email) {
    return res.status(400).json({ error: 'No email address on this account.' })
  }

  const generatedLink = await generateEmailVerificationLink(email)
  const oobCode = new URL(generatedLink).searchParams.get('oobCode') || ''
  const verificationUrl = `${config.frontendUrl}/verify-email?oobCode=${encodeURIComponent(oobCode)}`

  await sendEmailVerificationEmail({ to: email, verificationUrl })

  return res.json({ ok: true })
}
