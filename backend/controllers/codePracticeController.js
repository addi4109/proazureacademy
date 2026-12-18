import { ObjectId } from '../lib/objectId.js'
import { database } from '../database.js'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { executeCode } from '../services/codeExecutionService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'

const submissions = database.collection('codeSubmissions')
const courses = database.collection('courses')
const enrollments = database.collection('learningEnrollments')

const RATE_LIMIT_WINDOW_MS = 60 * 1000
const RATE_LIMIT_MAX = 15
const rateBuckets = new Map()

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

function checkRateLimit(accountId) {
  const now = Date.now()
  const bucket = rateBuckets.get(accountId) || []
  const recent = bucket.filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS)
  if (recent.length >= RATE_LIMIT_MAX) {
    const error = new Error('Too many code submissions. Please wait before trying again.')
    error.status = 429
    throw error
  }
  recent.push(now)
  rateBuckets.set(accountId, recent)
}

function normalizeOutput(value) {
  return String(value ?? '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''))
    .join('\n')
    .trim()
}

function findCodePracticeQuestion(course, questionId) {
  const chapters = Array.isArray(course?.chapterDetails) ? course.chapterDetails : []
  for (const chapter of chapters) {
    const lists = [chapter?.blocks, ...(Array.isArray(chapter?.sections) ? chapter.sections.map((s) => s?.blocks) : [])]
    for (const blocks of lists) {
      if (!Array.isArray(blocks)) continue
      for (const block of blocks) {
        if (block?.type === 'code-practice' && String(block?.id || '') === String(questionId || '')) {
          return block
        }
      }
    }
  }
  return null
}

function studentIdFor(req) {
  const { uid, email } = identity(req)
  return uid || email
}

async function findCourse(courseId) {
  if (!ObjectId.isValid(courseId)) return null
  return courses.findOne({ _id: new ObjectId(courseId) })
}

export const runCodePractice = asyncHandler(async (req, res) => {
  const accountId = accountIdFor(req)
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  const courseId = String(req.body?.courseId || '').trim()
  const questionId = String(req.body?.questionId || '').trim()
  const language = String(req.body?.language || '').trim()
  const code = String(req.body?.code || '')
  const stdin = req.body?.stdin !== undefined ? String(req.body.stdin) : ''
  console.info('[code-practice] run:stdin-received', {
    questionId,
    courseId,
    language,
    stdin,
    stdinLength: stdin.length,
  })

  if (!courseId || !questionId) {
    return res.status(400).json({ error: 'courseId and questionId are required.' })
  }
  if (!code.trim()) {
    return res.status(400).json({ error: 'Code is required.' })
  }

  try {
    checkRateLimit(accountId)
  } catch (error) {
    return res.status(error.status || 429).json({ error: error.message })
  }

  const course = await findCourse(courseId)
  if (!course) return res.status(404).json({ error: 'Course not found.' })

  const question = findCodePracticeQuestion(course, questionId)
  if (!question) return res.status(404).json({ error: 'Code practice question not found.' })

  const allowedLanguage = String(question.language || '').trim() || language
  console.info('[code-practice] run:forward-to-executor', {
    questionId,
    language: language || allowedLanguage,
    stdin,
    stdinLength: stdin.length,
  })
  const execution = await executeCode({ language: language || allowedLanguage, code, stdin })
  console.info('[code-practice] run:result', {
    questionId,
    status: execution.status,
    stdout: execution.stdout,
    stderr: execution.stderr,
    executionTimeMs: execution.executionTimeMs,
  })

  return res.json({
    ok: true,
    execution: {
      status: execution.status,
      stdout: execution.stdout,
      stderr: execution.stderr,
      executionTimeMs: execution.executionTimeMs,
      timedOut: execution.timedOut,
      exitCode: execution.exitCode,
    },
  })
})

export const submitCodePractice = asyncHandler(async (req, res) => {
  const accountId = accountIdFor(req)
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  const courseId = String(req.body?.courseId || '').trim()
  const questionId = String(req.body?.questionId || '').trim()
  const language = String(req.body?.language || '').trim()
  const code = String(req.body?.code || '')

  if (!courseId || !questionId) {
    return res.status(400).json({ error: 'courseId and questionId are required.' })
  }
  if (!code.trim()) {
    return res.status(400).json({ error: 'Code is required.' })
  }

  try {
    checkRateLimit(accountId)
  } catch (error) {
    return res.status(error.status || 429).json({ error: error.message })
  }

  const course = await findCourse(courseId)
  if (!course) return res.status(404).json({ error: 'Course not found.' })

  const question = findCodePracticeQuestion(course, questionId)
  if (!question) return res.status(404).json({ error: 'Code practice question not found.' })

  const rawTestCases = Array.isArray(question.testCases) ? question.testCases : []
  // Ignore empty test case rows left behind by older course content.
  const testCases = rawTestCases.filter(
    (testCase) =>
      String(testCase?.input ?? '').trim() || String(testCase?.expectedOutput ?? '').trim(),
  )
  if (!testCases.length) {
    return res.status(400).json({
      error: 'This question has no test cases with input or expected output configured.',
    })
  }

  const runLanguage = language || String(question.language || '').trim()
  const maxMarks = Number.isFinite(Number(question.maxMarks)) ? Number(question.maxMarks) : 10
  let passed = 0
  const caseResults = []
  let executionStatus = 'success'
  let executionTimeMs = 0
  let compileError = ''

  console.info('[code-practice] submit:start', {
    questionId,
    courseId,
    language: runLanguage,
    totalTestCases: testCases.length,
    maxMarks,
  })

  for (let index = 0; index < testCases.length; index += 1) {
    const testCase = testCases[index] || {}
    const testCaseId = String(testCase.id || index)
    const input = String(testCase.input || '')
    const expected = normalizeOutput(testCase.expectedOutput || '')

    console.info('[code-practice] test:start', {
      questionId,
      testCaseId,
      index,
      hidden: Boolean(testCase.hidden),
      input,
      expectedOutput: expected,
    })

    const result = await executeCode({ language: runLanguage, code, stdin: input })
    executionTimeMs += Number(result.executionTimeMs || 0)

    if (result.status !== 'success') {
      executionStatus = result.status
      if (result.status === 'compile_error' && !compileError) compileError = result.stderr
      console.info('[code-practice] test:result', {
        questionId,
        testCaseId,
        index,
        status: result.status,
        actualOutput: result.stdout,
        expectedOutput: expected,
        passed: false,
        executionTimeMs: result.executionTimeMs,
      })
      caseResults.push({
        index,
        passed: false,
        status: result.status,
        actualOutput: result.stdout,
        stderr: result.stderr,
        executionTimeMs: result.executionTimeMs,
      })
      continue
    }
    const actual = normalizeOutput(result.stdout)
    const didPass = actual === expected
    if (didPass) passed += 1
    console.info('[code-practice] test:result', {
      questionId,
      testCaseId,
      index,
      status: 'success',
      actualOutput: actual,
      expectedOutput: expected,
      passed: didPass,
      executionTimeMs: result.executionTimeMs,
    })
    caseResults.push({
      index,
      passed: didPass,
      status: 'success',
      actualOutput: result.stdout,
      stderr: result.stderr,
      executionTimeMs: result.executionTimeMs,
    })
  }

  const total = testCases.length
  const accuracy = total > 0 ? Math.round((passed / total) * 100) : 0
  const failed = total - passed
  const marksObtained = total > 0 ? Math.round((passed / total) * maxMarks * 100) / 100 : 0

  const submissionDoc = {
    studentId: studentIdFor(req),
    accountId,
    courseId,
    questionId,
    language: runLanguage,
    code,
    passedTestCases: passed,
    totalTestCases: total,
    failedTestCases: failed,
    accuracyPercentage: accuracy,
    marksObtained,
    maxMarks,
    submissionDate: new Date(),
    executionStatus,
    executionTimeMs,
    compileError: compileError || null,
    caseResults: caseResults.map((result) => ({
      index: result.index,
      passed: result.passed,
      status: result.status,
    })),
  }

  await submissions.insertOne(submissionDoc)

  // Track best score per question in enrollment.
  const existing = await enrollments.findOne({ accountId, courseId })
  const bestScores = (existing?.codePracticeBestScores && typeof existing.codePracticeBestScores === 'object')
    ? existing.codePracticeBestScores
    : {}
  const previousBest = Number(bestScores[questionId] || 0)
  const bestScore = Math.max(previousBest, accuracy)
  bestScores[questionId] = bestScore

  const completedChapters = Array.isArray(existing?.completedChapters) ? existing.completedChapters : []
  // Mark chapter complete if the student passes with >= 70% accuracy.
  const chapterIndex = findChapterIndex(course, questionId)
  let nextCompleted = completedChapters
  if (accuracy >= 70 && chapterIndex !== -1 && !completedChapters.includes(chapterIndex)) {
    nextCompleted = [...completedChapters, chapterIndex].sort((a, b) => a - b)
  }

  await enrollments.updateOne(
    { accountId, courseId },
    {
      $set: {
        accountId,
        courseId,
        updatedAt: new Date(),
        codePracticeBestScores: bestScores,
        completedChapters: nextCompleted,
      },
      $setOnInsert: { createdAt: new Date(), quizResults: {} },
    },
    { upsert: true },
  )

  console.info('[code-practice] submit:done', {
    questionId,
    passedTestCases: passed,
    totalTestCases: total,
    accuracyPercentage: accuracy,
    marksObtained,
    maxMarks,
    executionStatus,
  })

  return res.json({
    ok: true,
    result: {
      accuracyPercentage: accuracy,
      totalTestCases: total,
      passedTestCases: passed,
      failedTestCases: failed,
      executionStatus,
      executionTimeMs,
      compileError: compileError || null,
      bestScore,
      marksObtained,
      maxMarks,
      feedback: buildFeedback(caseResults, total, passed),
    },
  })
})

function findChapterIndex(course, questionId) {
  const chapters = Array.isArray(course?.chapterDetails) ? course.chapterDetails : []
  for (let i = 0; i < chapters.length; i += 1) {
    const chapter = chapters[i]
    const lists = [chapter?.blocks, ...(Array.isArray(chapter?.sections) ? chapter.sections.map((s) => s?.blocks) : [])]
    for (const blocks of lists) {
      if (!Array.isArray(blocks)) continue
      if (blocks.some((b) => b?.type === 'code-practice' && String(b?.id) === String(questionId))) return i
    }
  }
  return -1
}

function buildFeedback(caseResults, total, passed) {
  const failedCount = total - passed
  if (failedCount === 0) return 'All test cases passed. Great work!'
  const failedIndexes = caseResults.filter((r) => !r.passed).map((r) => r.index + 1)
  return `${failedCount} test case(s) failed (cases ${failedIndexes.join(', ')}). Check edge cases and output formatting. Hidden test inputs and expected answers are not shown.`
}

export const listCodePracticeSubmissions = asyncHandler(async (req, res) => {
  const accountId = accountIdFor(req)
  if (!accountId) return res.status(401).json({ error: 'Login session is required.' })

  const courseId = String(req.query?.courseId || '').trim()
  const questionId = String(req.query?.questionId || '').trim()
  if (!courseId || !questionId) {
    return res.status(400).json({ error: 'courseId and questionId are required.' })
  }

  const rows = await submissions
    .find({ accountId, courseId, questionId })
    .sort({ submissionDate: -1 })
    .limit(20)
    .toArray()

  const best = rows.reduce((max, row) => Math.max(max, Number(row.accuracyPercentage || 0)), 0)

  return res.json({
    submissions: rows.map((row) => ({
      id: row._id.toString(),
      language: row.language,
      passedTestCases: row.passedTestCases,
      totalTestCases: row.totalTestCases,
      accuracyPercentage: row.accuracyPercentage,
      submissionDate: row.submissionDate,
      executionStatus: row.executionStatus,
      bestScore: best,
    })),
    bestScore: best,
  })
})