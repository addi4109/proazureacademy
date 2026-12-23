import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { database } from '../database.js'
import { config } from '../config.js'
import { paginate, readPaging } from '../lib/pagination.js'
import {
  isMailConfigured,
  isSupportMailConfigured,
  sendSupportEmail,
} from '../services/mailService.js'

const tickets = database.collection('supportTickets')
const counters = database.collection('supportTicketCounters')
const userNotifications = database.collection('userNotifications')

const ALLOWED_STATUSES = ['Open', 'In Progress', 'Resolved', 'Closed']
const ALLOWED_PORTALS = ['Student', 'Faculty', 'Institute']

function text(value) {
  return String(value || '').trim()
}

function sanitize(value, maxLength = 2000) {
  return text(value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, maxLength)
}

function adminRecipients() {
  const configured = Array.isArray(config.registrationNotificationRecipients)
    ? config.registrationNotificationRecipients.filter(Boolean)
    : []
  const recipients = configured.length
    ? configured
    : [config.smtpEmail || 'proazureacademy@gmail.com'].filter(Boolean)

  // The support mailbox always receives a copy of new tickets.
  if (config.smtpSupportEmail && !recipients.includes(config.smtpSupportEmail)) {
    return [...recipients, config.smtpSupportEmail]
  }
  return recipients
}

// Mail must never break the ticket workflow, so failures are swallowed.
async function sendTicketMail(ticket, { subject, lines }) {
  if (!(isMailConfigured() || isSupportMailConfigured()) || !ticket?.email) return
  try {
    await sendSupportEmail({
      to: ticket.email,
      subject,
      text: [
        `Hello ${ticket.userName || 'there'},`,
        '',
        ...lines,
        '',
        `Ticket ID: ${ticket.ticketId}`,
        `Subject: ${ticket.subject || '—'}`,
        `Current status: ${ticket.status || '—'}`,
        '',
        'You can follow this case from the Help & Support section of your portal.',
        '',
        'ProAzure Academy',
      ].join('\n'),
    })
  } catch {
    // Ignore mail delivery failures.
  }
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
    replies: [],
    hasUnreadReply: false,
    createdAt: now,
    updatedAt: now,
  }

  await tickets.insertOne(ticket)

  const adminEmails = adminRecipients()

  if (isMailConfigured() || isSupportMailConfigured()) {
    void (async () => {
      try {
        await sendSupportEmail({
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
        await sendSupportEmail({
          to: adminEmails,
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

  const allItems = await tickets.find(filter).sort({ createdAt: -1 }).toArray()
  const { items, pagination } = paginate(allItems, readPaging(req.query))
  res.json({ tickets: items, ...(pagination ? { pagination } : {}) })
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

  const message = sanitize(req.body?.message, 4000)
  const now = new Date()
  const update = { status, updatedAt: now, lastStatusUpdatedAt: now }
  if (message) {
    update.statusMessage = message
    update.lastStatusMessage = message
  }

  const result = await tickets.findOneAndUpdate(
    { _id: new ObjectId(id) },
    { $set: update },
    { returnDocument: 'after' },
  )

  const ticket = result?.value ?? result
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found.' })
  }

  void sendTicketMail(ticket, {
    subject: `Support ticket ${ticket.ticketId} is now ${status}`,
    lines: [
      `The status of your support ticket has been updated to ${status}.`,
      message ? `\nMessage from our support team:\n${message}` : '',
      '',
      `Updated: ${now.toLocaleString()}`,
    ].filter(Boolean),
  })

  res.json({ ticket })
})

export const replyToSupportTicket = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid ticket id.' })
  }

  const message = sanitize(req.body?.message, 4000)
  if (!message) {
    return res.status(400).json({ error: 'Reply message is required.' })
  }

  const ticket = await tickets.findOne({ _id: new ObjectId(id) })
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found.' })
  }

  const replies = Array.isArray(ticket.replies) ? ticket.replies : []
  const lastReply = replies.length ? replies[replies.length - 1] : null
  if (lastReply && lastReply.message === message && lastReply.sender === 'admin' && (Date.now() - new Date(lastReply.createdAt).getTime()) < 2 * 60 * 1000) {
    return res.status(409).json({ error: 'Duplicate reply detected.', ticket })
  }

  const now = new Date()
  const senderName = sanitize(req.admin?.name || req.admin?.email || 'Support Team', 120)
  const reply = {
    _id: new ObjectId(),
    sender: 'admin',
    senderName,
    message,
    createdAt: now,
    read: false,
  }

  const result = await tickets.findOneAndUpdate(
    { _id: new ObjectId(id) },
    {
      $push: { replies: reply },
      $set: {
        updatedAt: now,
        lastReplyAt: now,
        lastAdminReplyAt: now,
        lastAdminReplyMessage: message,
        hasUnreadReply: true,
      },
    },
    { returnDocument: 'after' },
  )

  const updatedTicket = result?.value ?? result

  const userId = text(ticket.userId) || text(ticket.email).toLowerCase()
  if (userId) {
    try {
      await userNotifications.insertOne({
        notificationId: new ObjectId(),
        userId,
        userName: text(ticket.userName),
        email: text(ticket.email).toLowerCase(),
        portalType: text(ticket.portalType),
        title: `New reply on ticket ${ticket.ticketId}`,
        message: `Support team replied to your ticket: ${message.slice(0, 160)}`,
        category: 'Support',
        actionLink: null,
        ticketId: text(ticket.ticketId),
        read: false,
        createdAt: now,
      })
    } catch {
      // Notification failures must not affect reply persistence.
    }
  }

  void sendTicketMail(updatedTicket || ticket, {
    subject: `New reply on support ticket ${ticket.ticketId}`,
    lines: [
      'Our support team added a new reply to your ticket.',
      '',
      'Reply:',
      message,
      '',
      `Replied: ${now.toLocaleString()}`,
    ],
  })

  res.status(201).json({ ticket: updatedTicket, reply })
})

export const markSupportTicketRead = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid ticket id.' })
  }

  const { uid, email } = identity(req)
  const clauses = []
  if (uid) clauses.push({ userId: uid })
  if (email) clauses.push({ email })
  if (!clauses.length) return res.status(401).json({ error: 'Login session is required.' })

  const ticket = await tickets.findOne({ _id: new ObjectId(id), $or: clauses })
  if (!ticket) {
    return res.status(404).json({ error: 'Ticket not found.' })
  }

  const now = new Date()
  await tickets.updateOne(
    { _id: new ObjectId(id) },
    { $set: { userLastReadAt: now, hasUnreadReply: false, 'replies.$[].read': true } },
  )

  const userId = text(ticket.userId) || text(ticket.email).toLowerCase()
  if (userId && ticket.ticketId) {
    await userNotifications.updateMany(
      { userId, ticketId: text(ticket.ticketId), read: false },
      { $set: { read: true, readAt: now } },
    ).catch(() => {})
  }

  const updated = await tickets.findOne({ _id: new ObjectId(id) })
  res.json({ ticket: updated })
})
