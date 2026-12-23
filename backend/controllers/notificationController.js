import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { database } from '../database.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { paginate, readPaging } from '../lib/pagination.js'

const notifications = database.collection('notifications')
const userNotifications = database.collection('userNotifications')

const ALLOWED_CATEGORIES = ['Announcement', 'General', 'Course Update', 'Event', 'Important', 'Alert', 'Support']
const ALLOWED_RECIPIENT_TYPES = ['students', 'faculty', 'institutes', 'institute-students', 'institute-faculty', 'everyone']

function text(value) {
  return String(value || '').trim()
}

function sanitize(value, maxLength = 2000) {
  return text(value).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, maxLength)
}

const DANGEROUS_ACTION_LINK_TOKENS = ['javascript', 'data', 'vbscript', 'file', 'blob']

function normalizeActionLink(value) {
  const raw = sanitize(value, 500)
  if (!raw) return null

  // Decode a few layers so encoded dangerous schemes cannot bypass validation.
  let decoded = raw
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    } catch {
      break
    }
  }

  const compact = decoded.toLowerCase().replace(/\s+/g, '')
  if (DANGEROUS_ACTION_LINK_TOKENS.some((token) => compact.includes(token))) {
    return null
  }

  // Safe internal application path.
  if (raw.startsWith('/')) {
    if (raw.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(raw)) return null
    return raw
  }

  // Safe external URL.
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    return null
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  if (!parsed.hostname) return null
  return raw
}

export function isSafeActionLink(value) {
  return normalizeActionLink(value) !== null
}

export { normalizeActionLink }

function identity(req) {
  return {
    uid: text(req.firebaseUser?.uid),
    email: text(req.firebaseUser?.email).toLowerCase(),
  }
}

function userIdForApproval(approval) {
  return text(approval.firebaseUid) || text(approval.email).toLowerCase()
}

async function resolveRecipients(recipientType, instituteId) {
  const approvedFilter = { status: 'approved', active: { $ne: false }, lifecycleStatus: { $ne: 'pending_deletion' } }

  if (recipientType === 'students') {
    const rows = await registrationApprovalModel.find({ ...approvedFilter, role: { $in: ['Student', 'student'] } }).toArray()
    return rows
  }

  if (recipientType === 'faculty') {
    const rows = await registrationApprovalModel.find({ ...approvedFilter, role: { $in: ['Faculty', 'faculty'] } }).toArray()
    return rows
  }

  if (recipientType === 'institutes') {
    const rows = await registrationApprovalModel.find({ ...approvedFilter, role: { $in: ['Institutions and Educators', 'institution', 'institute'] } }).toArray()
    return rows
  }

  if (recipientType === 'institute-students') {
    const rows = await registrationApprovalModel.find({
      ...approvedFilter,
      role: { $in: ['Student', 'student'] },
      instituteId: { $in: instituteIdValues(instituteId) },
    }).toArray()
    return rows
  }

  if (recipientType === 'institute-faculty') {
    const rows = await registrationApprovalModel.find({
      ...approvedFilter,
      role: { $in: ['Faculty', 'faculty'] },
      instituteId: { $in: instituteIdValues(instituteId) },
    }).toArray()
    return rows
  }

  if (recipientType === 'everyone') {
    const rows = await registrationApprovalModel.find(approvedFilter).toArray()
    return rows
  }

  return []
}

function instituteIdValues(value) {
  const id = text(value)
  const values = id ? [id] : []
  if (id && ObjectId.isValid(id)) values.push(new ObjectId(id))
  return values
}

export const createNotification = asyncHandler(async (req, res) => {
  const title = sanitize(req.body?.title, 160)
  const message = sanitize(req.body?.message, 4000)
  const category = ALLOWED_CATEGORIES.includes(text(req.body?.category)) ? text(req.body?.category) : 'General'
  const recipientType = ALLOWED_RECIPIENT_TYPES.includes(text(req.body?.recipientType)) ? text(req.body?.recipientType) : ''
  const instituteId = text(req.body?.instituteId)
  const actionLink = normalizeActionLink(req.body?.actionLink)

  if (!title || !message || !recipientType) {
    return res.status(400).json({ error: 'Title, message and recipient type are required.' })
  }

  if (recipientType.startsWith('institute-') && !instituteId) {
    return res.status(400).json({ error: 'Institute is required for this recipient type.' })
  }

  const recipients = await resolveRecipients(recipientType, instituteId)
  const uniqueRecipients = []
  const seen = new Set()
  for (const approval of recipients) {
    const userId = userIdForApproval(approval)
    if (!userId || seen.has(userId)) continue
    seen.add(userId)
    uniqueRecipients.push({ userId, userName: text(approval.name), email: text(approval.email).toLowerCase(), portalType: text(approval.role) })
  }

  const now = new Date()
  const notificationDoc = {
    title,
    message,
    category,
    recipientType,
    instituteId: instituteId || null,
    actionLink: actionLink || null,
    recipientCount: uniqueRecipients.length,
    createdBy: text(req.admin?.email || req.admin?.id || 'admin'),
    createdAt: now,
    status: 'Sent',
  }

  const result = await notifications.insertOne(notificationDoc)
  const notificationId = result.insertedId

  if (uniqueRecipients.length) {
    const docs = uniqueRecipients.map((recipient) => ({
      notificationId,
      userId: recipient.userId,
      userName: recipient.userName,
      email: recipient.email,
      portalType: recipient.portalType,
      title,
      message,
      category,
      actionLink: actionLink || null,
      read: false,
      createdAt: now,
    }))
    await userNotifications.insertMany(docs, { ordered: false }).catch(() => {})
  }

  res.status(201).json({ notification: { ...notificationDoc, _id: notificationId }, recipientCount: uniqueRecipients.length })
})

export const listAdminNotifications = asyncHandler(async (req, res) => {
  const allItems = await notifications.find({}).sort({ createdAt: -1 }).toArray()
  const { items, pagination } = paginate(allItems, readPaging(req.query))
  res.json({
    notifications: items.map((item) => ({ ...item, actionLink: normalizeActionLink(item.actionLink) })),
    ...(pagination ? { pagination } : {}),
  })
})

export const deleteAdminNotification = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid notification id.' })
  }

  await userNotifications.deleteMany({ notificationId: new ObjectId(id) })
  const result = await notifications.deleteOne({ _id: new ObjectId(id) })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Notification not found.' })
  }

  res.json({ ok: true })
})

export const listMyNotifications = asyncHandler(async (req, res) => {
  const { uid, email } = identity(req)
  const userIds = [uid, email].filter(Boolean)
  if (!userIds.length) return res.status(401).json({ error: 'Login session is required.' })

  const items = await userNotifications.find({ userId: { $in: userIds } }).sort({ createdAt: -1 }).toArray()
  res.json({ notifications: items.map((item) => ({ ...item, actionLink: normalizeActionLink(item.actionLink) })) })
})

export const markNotificationRead = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid notification id.' })
  }

  const { uid, email } = identity(req)
  const userIds = [uid, email].filter(Boolean)
  if (!userIds.length) return res.status(401).json({ error: 'Login session is required.' })
  const result = await userNotifications.updateOne(
    { _id: new ObjectId(id), userId: { $in: userIds } },
    { $set: { read: true, readAt: new Date() } },
  )

  if (!result.matchedCount) {
    return res.status(404).json({ error: 'Notification not found.' })
  }

  res.json({ ok: true })
})

export const markAllNotificationsRead = asyncHandler(async (req, res) => {
  const { uid, email } = identity(req)
  const userIds = [uid, email].filter(Boolean)
  if (!userIds.length) return res.status(401).json({ error: 'Login session is required.' })

  await userNotifications.updateMany({ userId: { $in: userIds }, read: false }, { $set: { read: true, readAt: new Date() } })
  res.json({ ok: true })
})

export const deleteMyNotification = asyncHandler(async (req, res) => {
  const { id } = req.params
  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'Invalid notification id.' })
  }

  const { uid, email } = identity(req)
  const userIds = [uid, email].filter(Boolean)
  if (!userIds.length) return res.status(401).json({ error: 'Login session is required.' })
  const result = await userNotifications.deleteOne({ _id: new ObjectId(id), userId: { $in: userIds } })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Notification not found.' })
  }

  res.json({ ok: true })
})
