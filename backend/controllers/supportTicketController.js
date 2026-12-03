import { ObjectId } from 'mongodb'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { database } from '../mongo.js'
import { config } from '../config.js'
import { isMailConfigured, sendEmail } from '../services/mailService.js'

const tickets = database.collection('supportTickets')
const counters = database.collection('supportTicketCounters')

const ALLOWED_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed']
const ALLOWED_PORTALS = ['Student', 'Faculty', 'Institute']

function text(value) {
  return String(value || '').trim()
}

function sanitize(value, maxLength = 2000) {
  return text(value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, maxLength)
}

function identity(req) {
  return {
    uid: text(req.firebaseUser?.uid),
    email: text(req.firebaseUser?.email).toLowerCase(),
    name: text(req.firebaseUser?.name || req.firebaseUser?.displayName),
  }
}

async function nextTicketId() {
  const result = await counters.findOneAndUpdate(
    { _id: 'ticket' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  )
  const seq = Number(result?.seq ?? result?.value?.seq ?? 1)
  return `PA-${String(seq).padStart(4, '0')}`
}

export const createSupportTicket = asyncHandler(async (req, res) => {
  const { uid, email, name: authName } = identity(req)
  if (!uid && !email) {
    return res.status(401).json({ error: 'Login session is required.' })
  }

  const userName = sanitize(req.body?.name || authName || email.split('@')[0] || 'User', 120)
  const userEmail = sanitize(req.body?.email || email, 160).toLowerCase()
  const portalType = ALLOWED_PORTALS.includes(text(req.body?.portalType)) ? text(req.body?.portalType) : 'Student'
  const category = sanitize(req.body?.category || 'General Support', 80)
  const subject = sanitize(req.body?.subject, 160)
  const description = sanitize(req.body?.description, 4000)

  if (!userName || !userEmail || !subject || !description) {
    return res.status(400).json({ error: 'Name, email, subject and description are required.' })
  }

  // Prevent rapid duplicate submissions.
  const recent = await tickets.findOne({
    $or: [{ userId: uid }, { email: userEmail }],
    subject,
    description,
    createdAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
  })
  if (recent) {
    return res.status(409).json({ error: 'Duplicate ticket submission detected.', ticket: recent })
  }

  const ticketId = await nextTicketId()
  const now = new Date()
  const ticket = {
    ticketId,
    userId: uid || userEmail,
    userName,
    email: userEmail,
    portalType,
    category,
    subject,
    description,
    status: 'Open',
    createdAt: now,
    updatedAt: now,
  }

  await tickets.insertOne(ticket)

  const adminEmail = config.registrationNotificationRecipients?.[0] || config.smtpEmail || 'proazureacademy@gmail.com'

  if (isMailConfigured()) {
    void (async () => {
      try {
        await sendEmail({
          to: userEmail,
          subject: `Support ticket received: ${ticketId}`,
          text: `Hello ${userName},\n\nYour support ticket has been received.\n\nTicket ID: ${ticketId}\nSubject: ${subject}\nCategory: ${category}\nStatus: Open\nSubmitted: ${now.toLocaleString()}\n\nDescription:\n${description}\n\nWe will get back to you soon.\n\nProAzure Academy`,
        })
      } catch {
        // Email failures must not affect ticket persistence.
      }
    })()

    void (async () => {
      try {
        await sendEmail({
          to: adminEmail,
          subject: `New support ticket: ${ticketId}`,
          text: `A new support ticket was submitted.\n\nTicket ID: ${ticketId}\nUser: ${userName} (${userEmail})\nPortal: ${portalType}\nCategory: ${category}\nSubject: ${subject}\nStatus: Open\nSubmitted: ${now.toLocaleString()}\n\nDescription:\n${description}`,
        })
      } catch {
        // Email failures must not affect ticket persistence.
      }
    })()
  }

  res.status(201).json({ ticket })
})

export const listMySupportTickets = asyncHandler(async (req, res) => {
  const { uid, email } = identity(req)
  const clauses = []
  if (uid) clauses.push({ userId: uid })
  if (email) clauses.push({ email })
  if (!clauses.length) return res.status(401).json({ error: 'Login session is required.' })

  const items = await tickets
    .find({ $or: clauses })
    .sort({ createdAt: -1 })
    .toArray()

  res.json({ tickets: items })
})

export const listSupportTickets = asyncHandler(async (req, res) => {
  const filter = {}
  const status = text(req.query?.status)
  const portalType = text(req.query?.portalType)
  if (status && ALLOWED_STATUSES.includes(status)) filter.status = status
  if (portalType && ALLOWED_PORTALS.includes(portalType)) filter.portalType = portalType

  const items = await tickets.find(filter).sort({ createdAt: -1 }).toArray()
  res.json({ tickets: items })
})

export const updateSupportTicketStatus = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid ticket id.' })
  }

  const status = text(req.body?.status)
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Invalid ticket status.' })
  }

  const result = await tickets.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: { status, updatedAt: new Date() } },
    { returnDocument: 'after' },
  )

  const ticket = result?.value ?? result
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found.' })
  }

  res.json({ ticket })
})
