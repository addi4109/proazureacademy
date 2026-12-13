import { randomBytes } from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { database } from '../database.js'
import { certificatesModel as certificates } from '../models/certificatesModel.js'
import { profilesModel } from '../models/profileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'

const courses = database.collection('courses')
const enrollments = database.collection('learningEnrollments')

function identity(req) {
  return {
    uid: String(req.firebaseUser?.uid || '').trim(),
    email: String(req.firebaseUser?.email || '').trim().toLowerCase(),
  }
}

function accountIdFor(req) {
  const { uid, email } = identity(req)
  if (uid) return `uid:${uid}`
  if (email) return `email:${email}`
  return ''
}

function nameFromEmail(email) {
  if (!email) return ''

  const localPart = email.split('@')[0] || ''
  return localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

function identityFromAccountId(accountId) {
  const value = String(accountId || '').trim()
  if (value.startsWith('uid:')) return { uid: value.slice(4).trim(), email: '' }
  if (value.startsWith('email:')) return { uid: '', email: value.slice(6).trim().toLowerCase() }
  return { uid: '', email: value.toLowerCase() }
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function profileNameFor(accountId) {
  if (!accountId) return ''
  const profile = await profilesModel.findOne({ accountId })
  return String(profile?.name || '').trim()
}

async function approvalNameFor(accountId) {
  const { uid, email } = identityFromAccountId(accountId)
  const clauses = []
  if (uid) clauses.push({ firebaseUid: uid })
  if (email) clauses.push({ email: { $regex: `^${escapeRegExp(email)}$`, $options: 'i' } })
  if (!clauses.length) return ''

  const approval = await registrationApprovalModel.findOne(
    { $or: clauses, lifecycleStatus: { $ne: 'pending_deletion' } },
    { sort: { createdAt: -1 } },
  )
  return String(approval?.name || '').trim()
}

// Certificates must carry the learner's full profile name, not an email handle.
async function fullNameFor(accountId) {
  return (await profileNameFor(accountId)) || (await approvalNameFor(accountId))
}

async function learnerNameFor(req) {
  const { uid, email } = identity(req)
  const accountId = uid ? `uid:${uid}` : email ? `email:${email}` : ''
  return (await fullNameFor(accountId)) || nameFromEmail(email) || 'Learner'
}

function normalizeCompletedChapters(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(
    values
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value >= 0),
  )]
}

function courseChapterCount(course) {
  const detailCount = Array.isArray(course?.chapterDetails) ? course.chapterDetails.length : 0
  const chapterTotal = Number(course?.chapters)
  if (detailCount > 0) return detailCount
  return Number.isFinite(chapterTotal) && chapterTotal > 0 ? chapterTotal : 0
}

function certificateNumber() {
  const year = new Date().getFullYear()
  const suffix = randomBytes(4).toString('hex').toUpperCase()
  return `PA-${year}-${suffix}`
}

function publicCertificate(certificate, learnerName = '') {
  if (!certificate) return null

  return {
    id: String(certificate._id),
    courseId: String(certificate.courseId),
    courseTitle: certificate.courseTitle,
    learnerName: String(learnerName || certificate.learnerName || ''),
    programType: String(certificate.programType || 'course'),
    targetRole: String(certificate.targetRole || ''),
    certificateNumber: certificate.certificateNumber,
    issuedAt: certificate.issuedAt,
  }
}

async function findCourse(courseId) {
  if (!ObjectId.isValid(courseId)) return null
  return courses.findOne({ _id: new ObjectId(courseId) })
}

// GET /api/v1/certificates/mine
export async function listMyCertificates(req, res) {
  const accountId = accountIdFor(req)
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  const { uid, email } = identity(req)
  const possibleAccountIds = [accountId]
  if (uid) possibleAccountIds.push(`uid:${uid}`)
  if (email) possibleAccountIds.push(`email:${email}`)

  const rows = await certificates
    .find(
      { accountId: { $in: possibleAccountIds } },
      {
        projection: {
          courseId: 1,
          courseTitle: 1,
          learnerName: 1,
          certificateNumber: 1,
          issuedAt: 1,
          accountId: 1,
        },
      },
    )
    .sort({ issuedAt: -1 })
    .toArray()

  // Keep only one certificate per course if duplicates exist across account id variants.
  const seenCourses = new Set()
  const uniqueRows = rows.filter((row) => {
    const key = String(row.courseId)
    if (seenCourses.has(key)) return false
    seenCourses.add(key)
    return true
  })
  const rowsToUse = uniqueRows.length ? uniqueRows : rows
  const enrichedRows = await Promise.all(
    rowsToUse.map(async (row) => {
      if (row?.programType) return row
      const course = await findCourse(row?.courseId)
      if (!course) return row
      return {
        ...row,
        programType: course.programType === 'faculty-program' ? 'faculty-program' : 'course',
        targetRole: String(course.targetRole || ''),
      }
    }),
  )
  const learnerName = enrichedRows.length ? await fullNameFor(enrichedRows[0].accountId || accountId) : ''

  return res.json({ certificates: enrichedRows.map((row) => publicCertificate(row, learnerName)) })
}

// GET /api/v1/certificates/:courseId
export async function getCertificate(req, res) {
  const accountId = accountIdFor(req)
  const courseId = String(req.params?.courseId || '').trim()

  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })
  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })

  const { uid, email } = identity(req)
  const possibleAccountIds = [accountId]
  if (uid) possibleAccountIds.push(`uid:${uid}`)
  if (email) possibleAccountIds.push(`email:${email}`)

  let certificate = await certificates.findOne({ accountId: { $in: possibleAccountIds }, courseId })
  if (certificate && !certificate.programType) {
    const course = await findCourse(certificate.courseId)
    if (course) {
      certificate = {
        ...certificate,
        programType: course.programType === 'faculty-program' ? 'faculty-program' : 'course',
        targetRole: String(course.targetRole || ''),
      }
    }
  }
  const certificateAccountId = certificate?.accountId || accountId
  const learnerName = certificate ? await fullNameFor(certificateAccountId) : ''
  return res.json({ certificate: publicCertificate(certificate, learnerName) })
}

// POST /api/v1/certificates/:courseId/issue
export async function issueCertificate(req, res) {
  const accountId = accountIdFor(req)
  const courseId = String(req.params?.courseId || '').trim()

  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })
  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })

  const { uid, email } = identity(req)
  const possibleAccountIds = [accountId]
  if (uid) possibleAccountIds.push(`uid:${uid}`)
  if (email) possibleAccountIds.push(`email:${email}`)

  const existing = await certificates.findOne({ accountId: { $in: possibleAccountIds }, courseId })
  let learnerName = ''
  try {
    learnerName = await learnerNameFor(req)
  } catch (error) {
    console.error('Could not resolve learner name for certificate', error?.message || error)
    learnerName = nameFromEmail(identity(req).email) || 'Learner'
  }

  if (existing) {
    if (learnerName && existing.learnerName !== learnerName) {
      await certificates.updateOne(
        { _id: existing._id },
        { $set: { learnerName, updatedAt: new Date() } },
      )
      return res.json({ certificate: publicCertificate({ ...existing, learnerName }) })
    }
    return res.json({ certificate: publicCertificate(existing) })
  }

  async function findCourseById(id) {
    if (ObjectId.isValid(id)) {
      const found = await courses.findOne({ _id: new ObjectId(id) })
      if (found) return found
    }
    return courses.findOne({ _id: id })
  }

  const [course, enrollment] = await Promise.all([
    findCourseById(courseId),
    enrollments.findOne({ accountId: { $in: possibleAccountIds }, courseId }),
  ])

  if (!course) return res.status(404).json({ error: 'Course not found.' })

  const chapterCount = courseChapterCount(course)
  if (chapterCount <= 0) {
    return res.status(409).json({ error: 'This course has no chapters to complete.' })
  }

  const bodyCompleted = normalizeCompletedChapters(req.body?.completedChapters)
  const enrollmentCompleted = normalizeCompletedChapters(enrollment?.completedChapters)
  const completedChapters = enrollmentCompleted.length >= bodyCompleted.length ? enrollmentCompleted : bodyCompleted
  if (completedChapters.length < chapterCount) {
    return res.status(409).json({
      error: `Complete all chapters to earn this certificate. (${completedChapters.length}/${chapterCount})`,
      completedChapters: completedChapters.length,
      chapterCount,
    })
  }

  const issuedAt = new Date()
  let certificate
  try {
    const result = await certificates.findOneAndUpdate(
      { accountId, courseId },
      {
        $setOnInsert: {
          accountId,
          courseId,
          courseTitle: String(course.title || ''),
          learnerName,
          programType: course.programType === 'faculty-program' ? 'faculty-program' : 'course',
          targetRole: String(course.targetRole || ''),
          certificateNumber: certificateNumber(),
          issuedAt,
          createdAt: issuedAt,
        },
      },
      { upsert: true, returnDocument: 'after' },
    )
    certificate = result?.value ?? result
    if (!certificate || !certificate._id) {
      certificate = await certificates.findOne({ accountId: { $in: possibleAccountIds }, courseId })
    }
  } catch (error) {
    // A simultaneous issue request may have won the upsert race.
    if (error?.code !== 11000) throw error

    // A legacy unique index on { firebaseUid, courseId } can also raise 11000
    // because firebaseUid is not stored. Drop it once and retry the issue.
    if (error?.keyPattern?.firebaseUid) {
      try {
        await certificates.dropIndex('certificates_identity_course')
      } catch (dropError) {
        if (dropError?.code !== 27 && dropError?.codeName !== 'IndexNotFound') throw dropError
      }
      try {
        const retryResult = await certificates.findOneAndUpdate(
          { accountId, courseId },
          {
            $setOnInsert: {
              accountId,
              courseId,
              courseTitle: String(course.title || ''),
              learnerName,
              certificateNumber: certificateNumber(),
              issuedAt,
              createdAt: issuedAt,
            },
          },
          { upsert: true, returnDocument: 'after' },
        )
        certificate = retryResult?.value ?? retryResult
        if (!certificate || !certificate._id) {
          certificate = await certificates.findOne({ accountId: { $in: possibleAccountIds }, courseId })
        }
        return res.status(201).json({ certificate: publicCertificate(certificate) })
      } catch (retryError) {
        if (retryError?.code !== 11000) throw retryError
      }
    }

    certificate = await certificates.findOne({ accountId: { $in: possibleAccountIds }, courseId })
  }

  return res.status(201).json({ certificate: publicCertificate(certificate) })
}

// GET /api/v1/certificates/verify/:certificateNumber
export async function verifyCertificate(req, res) {
  const certificateNumber = String(req.params?.certificateNumber || '').trim()
  if (!certificateNumber) return res.status(400).json({ error: 'certificateNumber is required.' })

  const certificate = await certificates.findOne({ certificateNumber })
  if (!certificate) return res.status(404).json({ error: 'Certificate not found.' })

  const learnerName = await fullNameFor(certificate.accountId)
  return res.json({ valid: true, certificate: publicCertificate(certificate, learnerName) })
}
