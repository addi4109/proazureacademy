import { asyncHandler } from '../middlewares/asyncHandler.js'
import { sendSupportEmail, isMailConfigured, isSupportMailConfigured } from '../services/mailService.js'

const SUPPORT_RECIPIENT = 'supportproazureacademy@gmail.com'

function text(value) {
  return String(value || '').trim()
}

function sanitize(value, maxLength = 4000) {
  return text(value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, maxLength)
}

export const submitEnquiry = asyncHandler(async (req, res) => {
  const name = sanitize(req.body?.name, 120)
  const email = sanitize(req.body?.email, 160).toLowerCase()
  const organization = sanitize(req.body?.organization, 160)
  const interest = sanitize(req.body?.interestedIn || req.body?.interest, 120)
  const requirement = sanitize(req.body?.requirement || req.body?.message, 4000)
  const source = sanitize(req.body?.source || 'Website', 80)

  if (!name || !email || !requirement) {
    return res.status(400).json({ error: 'Name, email and requirement are required.' })
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Please provide a valid email address.' })
  }

  const subject = `New website enquiry: ${name}`

  const lines = [
    `Source: ${source}`,
    `Name: ${name}`,
    `Email: ${email}`,
    organization ? `Institute / Organization: ${organization}` : null,
    interest ? `Interested In: ${interest}` : null,
    '',
    'Requirement:',
    requirement,
  ].filter(Boolean)

  if (isMailConfigured() || isSupportMailConfigured()) {
    try {
      await sendSupportEmail({
        to: SUPPORT_RECIPIENT,
        subject,
        text: lines.join('\n'),
      })
    } catch (error) {
      // Keep the enquiry submission successful even if mail fails.
    }
  }

  res.status(201).json({ success: true })
})