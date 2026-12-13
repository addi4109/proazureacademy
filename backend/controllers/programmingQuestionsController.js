import { ObjectId } from '../lib/objectId.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import {
  PROGRAMMING_DIFFICULTIES,
  PROGRAMMING_LANGUAGES,
  PROGRAMMING_STATUSES,
  programmingQuestionsModel,
  publicProgrammingQuestion,
} from '../models/programmingQuestionModel.js'
import { CodeExecutionError, executeCode } from '../services/codeExecutionService.js'

const MAX_SOURCE_LENGTH = 40_000
const MAX_STDIN_LENGTH = 10_000

function normalizeText(value, limit = 500) {
  return String(value ?? '').trim().slice(0, limit)
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function sanitizeQuestion(body) {
  const marks = Number(body?.marks)
  return {
    title: normalizeText(body?.title, 200),
    statement: normalizeText(body?.statement, 20_000),
    marks: Number.isFinite(marks) ? Math.min(1000, Math.max(1, Math.round(marks))) : 0,
    difficulty: PROGRAMMING_DIFFICULTIES.includes(body?.difficulty) ? body.difficulty : 'Easy',
    language: PROGRAMMING_LANGUAGES.includes(body?.language) ? body.language : 'C++',
    inputFormat: normalizeText(body?.inputFormat, 3000),
    outputFormat: normalizeText(body?.outputFormat, 3000),
    constraints: normalizeText(body?.constraints, 3000),
    sampleInput: normalizeText(body?.sampleInput, 3000),
    sampleOutput: normalizeText(body?.sampleOutput, 3000),
    explanation: normalizeText(body?.explanation, 5000),
    starterCode: normalizeText(body?.starterCode, 10_000),
    status: PROGRAMMING_STATUSES.includes(body?.status) ? body.status : 'active',
  }
}

function validateQuestion(values) {
  const missing = []
  if (!values.statement) missing.push('problem statement')
  if (!values.marks) missing.push('marks')
  return missing
}

// GET /api/programming-questions
export const listProgrammingQuestions = asyncHandler(async (req, res) => {
  const filter = {}
  const search = normalizeText(req.query?.q, 120)
  const difficulty = normalizeText(req.query?.difficulty, 40)
  const language = normalizeText(req.query?.language, 40)

  if (search) {
    const pattern = { $regex: escapeRegExp(search), $options: 'i' }
    filter.$or = [{ title: pattern }, { statement: pattern }]
  }
  if (PROGRAMMING_DIFFICULTIES.includes(difficulty)) filter.difficulty = difficulty
  if (PROGRAMMING_LANGUAGES.includes(language)) filter.language = language

  const questions = await programmingQuestionsModel
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(300)
    .toArray()

  res.json({ questions: questions.map(publicProgrammingQuestion) })
})

// GET /api/programming-questions/:id
export const getProgrammingQuestion = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid question id.' })
  }

  const question = await programmingQuestionsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!question) return res.status(404).json({ error: 'Programming question not found.' })

  res.json({ question: publicProgrammingQuestion(question) })
})

// POST /api/programming-questions
export const createProgrammingQuestion = asyncHandler(async (req, res) => {
  const values = sanitizeQuestion(req.body)
  const missing = validateQuestion(values)
  if (missing.length) {
    return res.status(400).json({ error: `Missing or invalid: ${missing.join(', ')}.` })
  }

  const now = new Date()
  const result = await programmingQuestionsModel.insertOne({
    ...values,
    createdBy: normalizeText(req.admin?.email || req.admin?.accountId, 200) || 'admin',
    createdAt: now,
    updatedAt: now,
  })

  res.status(201).json({
    question: publicProgrammingQuestion({ _id: result.insertedId, ...values, createdAt: now }),
  })
})

// PUT /api/programming-questions/:id
export const updateProgrammingQuestion = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid question id.' })
  }

  const existing = await programmingQuestionsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!existing) return res.status(404).json({ error: 'Programming question not found.' })

  const values = sanitizeQuestion(req.body)
  const missing = validateQuestion(values)
  if (missing.length) {
    return res.status(400).json({ error: `Missing or invalid: ${missing.join(', ')}.` })
  }

  await programmingQuestionsModel.updateOne(
    { _id: existing._id },
    { $set: { ...values, updatedAt: new Date() } },
  )

  const question = await programmingQuestionsModel.findOne({ _id: existing._id })
  res.json({ question: publicProgrammingQuestion(question) })
})

// DELETE /api/programming-questions/:id
export const deleteProgrammingQuestion = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid question id.' })
  }

  const result = await programmingQuestionsModel.deleteOne({ _id: new ObjectId(req.params.id) })
  if (!result.deletedCount) {
    return res.status(404).json({ error: 'Programming question not found.' })
  }

  res.json({ ok: true })
})

// POST /api/programming-questions/run  { language, sourceCode, stdin }
export const runProgrammingCode = asyncHandler(async (req, res) => {
  const language = normalizeText(req.body?.language, 40)
  const sourceCode = String(req.body?.sourceCode ?? '')
  const stdin = String(req.body?.stdin ?? '')

  if (!PROGRAMMING_LANGUAGES.includes(language)) {
    return res.status(400).json({ error: 'Choose a supported programming language.' })
  }
  if (!sourceCode.trim()) {
    return res.status(400).json({ error: 'Write some code before running it.' })
  }
  if (sourceCode.length > MAX_SOURCE_LENGTH) {
    return res.status(400).json({ error: 'Code is too long to run.' })
  }
  if (stdin.length > MAX_STDIN_LENGTH) {
    return res.status(400).json({ error: 'Custom input is too long.' })
  }

  try {
    const result = await executeCode({ language, sourceCode, stdin })
    res.json({ result })
  } catch (error) {
    if (error instanceof CodeExecutionError) {
      return res.status(error.statusCode).json({ error: error.message })
    }
    throw error
  }
})
