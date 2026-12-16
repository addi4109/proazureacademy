import { ObjectId } from '../lib/objectId.js'
import { database } from '../database.js'
import { issueCertificate } from './certificatesController.js'

// Learning store for course enrollments, chapter progress and quiz results.
const enrollments = database.collection('learningEnrollments')
const courses = database.collection('courses')

const QUIZ_PASS_PERCENTAGE = 80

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

function normalizeCompletedChapters(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(
    values
      .map((value) => Number(value))
      .filter((value) => Number.isInteger(value) && value >= 0),
  )].sort((first, second) => first - second)
}

function normalizeQuizResults(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return value
}

function normalizeCompletedSections(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const next = {}
  for (const [chapterKey, list] of Object.entries(value)) {
    const chapterIndex = Number(chapterKey)
    if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || !Array.isArray(list)) continue
    const indexes = [...new Set(
      list
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item >= 0),
    )].sort((first, second) => first - second)
    if (indexes.length) next[String(chapterIndex)] = indexes
  }
  return next
}

function courseChapters(course) {
  return Array.isArray(course?.chapterDetails) ? course.chapterDetails : []
}

function courseChapterCount(course) {
  const detailCount = courseChapters(course).length
  const chapterTotal = Number(course?.chapters)
  if (detailCount > 0) return detailCount
  return Number.isFinite(chapterTotal) && chapterTotal > 0 ? chapterTotal : 0
}

function completionPercentage(completedChapters, chapterCount) {
  const total = Number(chapterCount) || 0
  if (total <= 0) return 0
  return Math.min(100, Math.round((completedChapters.length / total) * 100))
}

function buildProgress(enrollment, chapterCount) {
  const completedChapters = normalizeCompletedChapters(enrollment?.completedChapters)
  const completedSections = normalizeCompletedSections(enrollment?.completedSections)
  const quizResults = normalizeQuizResults(enrollment?.quizResults)
  const percentage = completionPercentage(completedChapters, chapterCount)
  return { completedChapters, completedSections, quizResults, percentage, completion: percentage }
}

function filterQuizQuestions(source) {
  if (!Array.isArray(source)) return []
  return source.filter(
    (question) => question?.question && Array.isArray(question.options) && question.options.length > 1,
  )
}

function quizQuestionsForChapter(course, chapterIndex) {
  const chapter = courseChapters(course)[chapterIndex]
  const source = Array.isArray(chapter?.quiz) ? chapter.quiz : chapter?.quiz?.questions
  return filterQuizQuestions(source)
}

// Quiz blocks can sit anywhere in a chapter (directly or inside a section), so
// the assessment endpoint resolves them by block id instead of chapter index.
function quizQuestionsForBlock(chapter, quizId) {
  const id = String(quizId || '').trim()
  if (!id) return []

  const blockLists = [
    ...(Array.isArray(chapter?.blocks) ? [chapter.blocks] : []),
    ...(Array.isArray(chapter?.sections)
      ? chapter.sections.map((section) => section?.blocks || [])
      : []),
  ]

  for (const blocks of blockLists) {
    const block = blocks.find((item) => item?.type === 'quiz' && String(item?.id || '') === id)
    if (block) return filterQuizQuestions(block.questions)
  }

  return []
}

async function findCourse(courseId) {
  if (!ObjectId.isValid(courseId)) return null
  return courses.findOne({ _id: new ObjectId(courseId) })
}

async function courseExists(courseId) {
  if (!ObjectId.isValid(courseId)) return null
  return courses.findOne(
    { _id: new ObjectId(courseId) },
    { projection: { _id: 1 } },
  )
}

// Progress endpoints only need the chapter total, not every chapter and quiz.
async function findCourseChapterCount(courseId) {
  if (!ObjectId.isValid(courseId)) return 0

  const counts = await findCourseChapterCounts([courseId])
  return counts.get(String(courseId)) || 0
}

async function findCourseChapterCounts(courseIds) {
  const ids = [...new Set(
    (Array.isArray(courseIds) ? courseIds : [])
      .filter((courseId) => ObjectId.isValid(courseId))
      .map(String),
  )]
  if (!ids.length) return new Map()

  const rows = await courses
    .find(
      { _id: { $in: ids.map((id) => new ObjectId(id)) } },
      { projection: { chapterDetails: 1, chapters: 1 } },
    )
    .toArray()

  return new Map(rows.map((row) => [String(row._id), courseChapterCount(row)]))
}

async function findEnrollment(accountId, courseId) {
  return enrollments.findOne({ accountId, courseId })
}

async function saveEnrollmentFields(accountId, courseId, fields) {
  await enrollments.updateOne(
    { accountId, courseId },
    {
      $set: { ...fields, accountId, courseId, updatedAt: new Date() },
      $setOnInsert: { createdAt: new Date() },
    },
    { upsert: true },
  )
}

// POST /api/v1/learning/enrollments  { courseId }
export async function enrollCourse(req, res) {
  const courseId = String(req.body?.courseId || '').trim()
  const accountId = accountIdFor(req)

  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  // Validate course exists when it is a valid ObjectId; don't hard-fail otherwise.
  if (ObjectId.isValid(courseId)) {
    const course = await courseExists(courseId)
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

  const rows = await enrollments.find({ accountId }, { projection: { courseId: 1 } }).toArray()
  const enrolledCourseIds = [...new Set(rows.map((row) => String(row.courseId)).filter(Boolean))]

  return res.status(201).json({ ok: true, enrolledCourseIds, enrolledCourseIdsCount: enrolledCourseIds.length })
}

// GET /api/v1/learning/progress/:courseId
export async function getLearningProgress(req, res) {
  const accountId = accountIdFor(req)
  const courseId = String(req.params?.courseId || '').trim()

  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })
  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })

  const [chapterCount, enrollment] = await Promise.all([
    findCourseChapterCount(courseId),
    findEnrollment(accountId, courseId),
  ])

  const completedChapters = normalizeCompletedChapters(enrollment?.completedChapters)
  if (chapterCount > 0 && completedChapters.length >= chapterCount) {
    try {
      await issueCertificate(
        { firebaseUser: req.firebaseUser, params: { courseId } },
        { status() { return this }, json() { return this } },
      )
    } catch (error) {
      console.error('Certificate issue failed while loading progress', error?.message || error)
    }
  }

  return res.json(buildProgress(enrollment, chapterCount))
}

// PUT /api/v1/learning/progress/:courseId  { completedChapters }
export async function saveLearningProgress(req, res) {
  const accountId = accountIdFor(req)
  const courseId = String(req.params?.courseId || '').trim()

  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })
  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })
  if (!Array.isArray(req.body?.completedChapters)) {
    return res.status(400).json({ error: 'completedChapters must be an array.' })
  }

  const chapterCount = await findCourseChapterCount(courseId)
  const completedChapters = normalizeCompletedChapters(req.body.completedChapters)
  const existingEnrollment = await findEnrollment(accountId, courseId)

  const fields = { completedChapters }
  if (req.body?.completedSections && typeof req.body.completedSections === 'object') {
    const mergedSections = normalizeCompletedSections(existingEnrollment?.completedSections)
    const incomingSections = normalizeCompletedSections(req.body.completedSections)
    for (const [chapterKey, list] of Object.entries(incomingSections)) {
      mergedSections[chapterKey] = [...new Set([...(mergedSections[chapterKey] || []), ...list])]
        .sort((first, second) => first - second)
    }
    fields.completedSections = mergedSections
  }

  await saveEnrollmentFields(accountId, courseId, fields)

  if (chapterCount > 0 && completedChapters.length >= chapterCount) {
    try {
      await issueCertificate(
        { firebaseUser: req.firebaseUser, params: { courseId } },
        { status() { return this }, json() { return this } },
      )
    } catch (error) {
      console.error('Certificate issue failed after progress save', error?.message || error)
      try {
        await issueCertificate(
          { firebaseUser: req.firebaseUser, params: { courseId } },
          { status() { return this }, json() { return this } },
        )
      } catch (retryError) {
        console.error('Certificate issue retry failed', retryError?.message || retryError)
      }
    }
  }

  const enrollment = await findEnrollment(accountId, courseId)
  return res.json({ ok: true, ...buildProgress(enrollment, chapterCount) })
}

// POST /api/v1/learning/assessments/:courseId/submit  { chapterIndex, answers }
export async function submitAssessment(req, res) {
  const accountId = accountIdFor(req)
  const courseId = String(req.params?.courseId || '').trim()
  const chapterIndex = Number(req.body?.chapterIndex)
  const quizId = String(req.body?.quizId || '').trim()
  const answers = req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {}

  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })
  if (!courseId) return res.status(400).json({ error: 'courseId is required.' })
  if (!Number.isInteger(chapterIndex) || chapterIndex < 0) {
    return res.status(400).json({ error: 'chapterIndex must be a non-negative integer.' })
  }
  if (quizId.length > 200) {
    return res.status(400).json({ error: 'quizId is invalid.' })
  }

  const course = await findCourse(courseId)
  if (!course) return res.status(404).json({ error: 'Course not found.' })

  const questions = quizId
    ? quizQuestionsForBlock(courseChapters(course)[chapterIndex], quizId)
    : quizQuestionsForChapter(course, chapterIndex)
  if (!questions.length) {
    return res
      .status(404)
      .json({ error: quizId ? 'This quiz was not found in this chapter.' : 'This chapter has no quiz.' })
  }

  let score = 0
  questions.forEach((question, index) => {
    const questionId = question?.id || String(index)
    const selected = Number(answers[questionId] ?? answers[String(index)] ?? answers[index])
    const answerIndex = Number(question?.answerIndex)
    if (Number.isInteger(selected) && selected === answerIndex) score += 1
  })

  const total = questions.length
  const percentage = Math.round((score / total) * 100)
  const result = {
    passed: percentage >= QUIZ_PASS_PERCENTAGE,
    score,
    total,
    percentage,
    answers,
    submittedAt: new Date().toISOString(),
  }

  const existing = await findEnrollment(accountId, courseId)
  const resultKey = quizId ? `q:${quizId}` : String(chapterIndex)
  const quizResults = { ...normalizeQuizResults(existing?.quizResults), [resultKey]: result }
  await saveEnrollmentFields(accountId, courseId, { quizResults })

  const enrollment = await findEnrollment(accountId, courseId)
  return res.json({ ok: true, ...buildProgress(enrollment, courseChapterCount(course)) })
}

// GET /api/v1/learning/enrollments/mine
export async function listMyEnrollments(req, res) {
  const accountId = accountIdFor(req)
  if (!accountId) return res.json({ enrolledCourseIds: [] })

  const rows = await enrollments
    .find(
      { accountId },
      { projection: { courseId: 1, completedChapters: 1, quizResults: 1 } },
    )
    .toArray()
  const enrolledCourseIds = [...new Set(rows.map((row) => String(row.courseId)).filter(Boolean))]
  const chapterCounts = await findCourseChapterCounts(enrolledCourseIds)
  const progressByCourseId = Object.fromEntries(
    rows.map((row) => [
      String(row.courseId),
      buildProgress(row, chapterCounts.get(String(row.courseId)) || 0),
    ]),
  )

  return res.json({ enrolledCourseIds, progressByCourseId })
}
