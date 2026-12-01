import { ObjectId } from 'mongodb'
import { database } from '../mongo.js'

// Minimal learning store for course enrollments (progress optional).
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

// POST /api/v1/learning/enrollments  { courseId }
export async function enrollCourse(req, res) {
  const courseId = String(req.body?.courseId || '').trim()
  const accountId = accountIdFor(req)

  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  // Validate course exists when it is a valid ObjectId; don't hard-fail otherwise.
  if (ObjectId.isValid(courseId)) {
    const course = await database.collection('courses').findOne({ _id: new ObjectId(courseId) })
    if (!course) return res.status(404).json({ error: 'Course not found.' })
  }

  await enrollments.updateOne(
    { accountId, courseId },
    {
      $set: { accountId, courseId, updatedAt: new Date() },
      $setOnInsert: { createdAt: new Date(), completedChapters: [], quizResults: {} },
    },
    { upsert: true },
  )

  const rows = await enrollments.find({ accountId }).toArray()
  const enrolledCourseIds = [...new Set(rows.map((row) => String(row.courseId)).filter(Boolean))]

  return res.status(201).json({ ok: true, enrolledCourseIds, enrolledCourseIdsCount: enrolledCourseIds.length })
}

// GET /api/v1/learning/enrollments/mine
export async function listMyEnrollments(req, res) {
  const accountId = accountIdFor(req)
  if (!accountId) return res.json({ enrolledCourseIds: [] })

  const rows = await enrollments.find({ accountId }).toArray()
  const enrolledCourseIds = [...new Set(rows.map((row) => String(row.courseId)).filter(Boolean))]
  return res.json({ enrolledCourseIds })
}
