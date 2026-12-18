import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { coursesModel, publicCourse } from '../models/coursesModel.js'
import { deleteImage, uploadAsset, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'
import { getAdminSession } from '../services/authService.js'

const datePattern = /^\d{4}-\d{2}-\d{2}$/
const blockTypes = new Set(['heading', 'subheading', 'description', 'list', 'table', 'upload', 'code-practice', 'quiz', 'code'])

function isValidDate(value) {
  return datePattern.test(value) && !Number.isNaN(Date.parse(value))
}

function readCourseFields(body) {
  const requestedProgramType = String(body?.programType || '').trim()
  return {
    title: String(body?.title || '').trim(),
    description: String(body?.description || '').trim(),
    domain: String(body?.domain || '').trim(),
    targetRole: String(body?.targetRole || '').trim(),
    programType:
      requestedProgramType === 'faculty-program'
        ? 'faculty-program'
        : requestedProgramType === 'course'
          ? 'course'
          : '',
    chapters: Number(body?.chapters),
    time: String(body?.time || '').trim(),
    startDate: String(body?.startDate || '').trim(),
    endDate: String(body?.endDate || '').trim(),
  }
}

function getMissingFields(values, { requireBanner = false, hasBanner = true } = {}) {
  const missing = []

  if (requireBanner && !hasBanner) missing.push('banner image')
  if (!values.title) missing.push('title')
  if (!values.description) missing.push('description')
  if (!values.domain) missing.push('domain')
  if (!Number.isInteger(values.chapters) || values.chapters < 1) missing.push('chapters')
  if (!values.time) missing.push('time')
  if (values.startDate && !isValidDate(values.startDate)) missing.push('a valid start date')
  if (values.endDate && !isValidDate(values.endDate)) missing.push('a valid end date')

  return missing
}

function parseChapterDetails(value) {
  if (value === undefined || value === null || value === '') return null

  try {
    const parsed = typeof value === 'string' ? JSON.parse(value) : value
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function readTableRows(block) {
  if (Array.isArray(block?.rows)) return block.rows

  if (typeof block?.value === 'string' && block.value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(block.value)
      if (Array.isArray(parsed)) return parsed
    } catch {
      return []
    }
  }

  return []
}

function sanitizeTableRows(rows) {
  if (!Array.isArray(rows)) return []

  const limitedRows = rows.slice(0, 30).map((row) =>
    Array.isArray(row)
      ? row.slice(0, 10).map((cell) => String(cell || '').slice(0, 500))
      : [],
  )
  const columnCount = limitedRows.reduce((max, row) => Math.max(max, row.length), 0)

  return limitedRows.map((row) =>
    Array.from({ length: columnCount }, (_, index) => row[index] || ''),
  )
}

function sanitizeBlocks(blocks) {
  if (!Array.isArray(blocks)) return []

  return blocks.slice(0, 50).map((block) => {
    const rows = sanitizeTableRows(readTableRows(block))
    const type = blockTypes.has(block?.type) ? block.type : rows.length ? 'table' : 'description'
    const quiz = type === 'quiz' ? sanitizeQuiz({ questions: block?.questions }) : null

    const sanitized = {
      id: String(block?.id || ''),
      type,
      value: String(block?.value || '').slice(0, 5000),
      items: Array.isArray(block?.items)
        ? block.items.map((item) => String(item || '').slice(0, 500)).filter(Boolean)
        : [],
      rows,
      fileName: String(block?.fileName || '').slice(0, 300),
      assetField: String(block?.assetField || '').slice(0, 120),
      url: String(block?.url || '').slice(0, 1000),
      publicId: String(block?.publicId || '').slice(0, 300),
      mimeType: String(block?.mimeType || '').slice(0, 120),
      resourceType: String(block?.resourceType || '').slice(0, 120),
      ...(quiz
        ? {
            title: String(block?.title || '').slice(0, 300),
            questions: quiz.questions,
          }
        : {}),
      ...(type === 'code'
        ? { questionId: String(block?.questionId || '').slice(0, 120) }
        : {}),
    }

    if (type === 'code-practice') {
      const languages = ['C', 'C++', 'Java', 'Python', 'JavaScript']
      const difficulties = ['Easy', 'Medium', 'Hard']
      const language = languages.includes(block?.language) ? block.language : 'Python'
      const difficulty = difficulties.includes(block?.difficulty) ? block.difficulty : 'Easy'
      const testCases = Array.isArray(block?.testCases)
        ? block.testCases.slice(0, 50).map((tc) => ({
            input: String(tc?.input || '').slice(0, 5000),
            expectedOutput: String(tc?.expectedOutput || '').slice(0, 5000),
            hidden: Boolean(tc?.hidden),
          }))
        : []

      Object.assign(sanitized, {
        title: String(block?.title || '').slice(0, 300),
        language,
        description: String(block?.description || '').slice(0, 5000),
        testCases,
        difficulty,
        maxMarks: Number.isFinite(Number(block?.maxMarks)) ? Number(block.maxMarks) : 10,
        programmingQuestionId: String(block?.programmingQuestionId || '').slice(0, 120),
        sampleInput: String(block?.sampleInput || '').slice(0, 3000),
        sampleOutput: String(block?.sampleOutput || '').slice(0, 3000),
        explanation: String(block?.explanation || '').slice(0, 5000),
      })
    }

    return sanitized
  })
}

function sanitizeQuiz(quiz) {
  const source = Array.isArray(quiz) ? quiz : quiz?.questions
  const questions = Array.isArray(source)
    ? source
      .slice(0, 20)
      .map((question) => {
        const options = Array.isArray(question?.options)
          ? question.options.slice(0, 6).map((option) => String(option || '').slice(0, 500))
          : []
        const parsedAnswerIndex = Number(question?.answerIndex)
        const answerIndex = Number.isInteger(parsedAnswerIndex) ? parsedAnswerIndex : 0

        return {
          id: String(question?.id || ''),
          question: String(question?.question || '').slice(0, 1000),
          options,
          answerIndex: answerIndex >= 0 && answerIndex < options.length ? answerIndex : 0,
        }
      })
      // Keep partially entered questions so admin edits are not silently dropped.
    : []

  return { questions }
}

function sanitizeChapters(chapters) {
  if (!Array.isArray(chapters)) return []

  return chapters.slice(0, 50).map((chapter) => ({
    title: String(chapter?.title || '').slice(0, 300),
    time: String(chapter?.time || '').slice(0, 120),
    description: String(chapter?.description || '').slice(0, 5000),
    blocks: sanitizeBlocks(chapter?.blocks),
    sections: Array.isArray(chapter?.sections)
      ? chapter.sections.slice(0, 50).map((section) => ({
        id: String(section?.id || ''),
        title: String(section?.title || '').slice(0, 300),
        blocks: sanitizeBlocks(section?.blocks),
      }))
      : [],
    quiz: sanitizeQuiz(chapter?.quiz),
  }))
}

function getRequestFiles(req) {
  const files = Array.isArray(req.files) ? req.files : []
  return {
    banner: files.find((file) => file.fieldname === 'banner'),
    assets: files.filter((file) => file.fieldname.startsWith('asset_')),
  }
}

function createPublicId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
}

async function uploadAssetFiles(chapters, assetFiles) {
  for (const chapter of chapters) {
    const blockLists = [chapter.blocks, ...chapter.sections.map((section) => section.blocks)]

    for (const blocks of blockLists) {
      for (const block of blocks) {
        const file = assetFiles.find((item) => item.fieldname === block.assetField)
        if (!file) continue

        const publicId = createPublicId('course-asset')
        const isVideo = String(file.mimetype || '').toLowerCase().startsWith('video/')
        const uploaded = await uploadAsset(file.buffer, publicId, isVideo ? 'video' : 'image')
        block.fileName = file.originalname
        block.url = uploaded.secure_url
        block.publicId = uploaded.public_id
        block.mimeType = file.mimetype || ''
        block.resourceType = uploaded.resource_type || ''
      }
    }
  }
}

function collectAssetPublicIds(chapters) {
  const publicIds = []

  for (const chapter of chapters) {
    const blockLists = [chapter.blocks, ...chapter.sections.map((section) => section.blocks)]

    for (const blocks of blockLists) {
      for (const block of blocks) {
        if (block.publicId) publicIds.push(block.publicId)
      }
    }
  }

  return publicIds
}

async function removeImages(publicIds, req) {
  for (const publicId of publicIds.filter(Boolean)) {
    try {
      await deleteImage(publicId)
    } catch (error) {
      error = {
        name: error?.name,
        code: error?.code,
        status: error?.status,
        message: String(error?.message || '').replace(/\?[^\s]*/g, ''),
      }
      logServerError('storage_delete_failed', error, req)
    }
  }
}

async function requestIncludesAdminAnswers(req) {
  const header = req.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return false
  try {
    const session = await getAdminSession(token)
    return Boolean(session)
  } catch {
    return false
  }
}

export const listCourses = asyncHandler(async (req, res) => {
  const includeFacultyPrograms = ['1', 'true', 'yes'].includes(
    String(req.query.includeFacultyPrograms || '').toLowerCase(),
  )
  const filter = includeFacultyPrograms
    ? {}
    : { programType: { $ne: 'faculty-program' } }
  const includeAnswers = await requestIncludesAdminAnswers(req)
  const courses = await coursesModel
    .find(filter, { projection: { assetPublicIds: 0 } })
    .sort({ createdAt: -1 })
    .toArray()

  res.json({ courses: courses.map((course) => publicCourse(course, { includeAnswers })) })
})

export const createCourse = asyncHandler(async (req, res) => {
  const values = readCourseFields(req.body)
  const { banner, assets } = getRequestFiles(req)
  const missing = getMissingFields(values, { requireBanner: true, hasBanner: Boolean(banner) })

  if (missing.length) {
    return res.status(400).json({ error: `Missing or invalid: ${missing.join(', ')}.` })
  }

  const chapterDetails = sanitizeChapters(parseChapterDetails(req.body?.chapterDetails) || [])
  const bannerPublicId = createPublicId('course')
  const uploadedBanner = await uploadImage(banner.buffer, bannerPublicId)
  await uploadAssetFiles(chapterDetails, assets)
  const assetPublicIds = collectAssetPublicIds(chapterDetails)

  const programType = values.programType || 'course'
  const result = await coursesModel.insertOne({
    ...values,
    programType,
    endDate: values.endDate || null,
    imageUrl: uploadedBanner.secure_url,
    publicId: uploadedBanner.public_id,
    chapterDetails,
    assetPublicIds,
    createdAt: new Date(),
  })

  res.status(201).json({
    course: publicCourse(
      {
        _id: result.insertedId,
        ...values,
        programType,
        imageUrl: uploadedBanner.secure_url,
        chapterDetails,
      },
      { includeAnswers: true },
    ),
  })
})

export const updateCourse = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid course id.' })
  }

  const course = await coursesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' })
  }

  const values = readCourseFields(req.body)
  const programType = values.programType || course.programType || 'course'
  const missing = getMissingFields(values)

  if (missing.length) {
    return res.status(400).json({ error: `Missing or invalid: ${missing.join(', ')}.` })
  }

  const { banner, assets } = getRequestFiles(req)
  const hasNewChapters = parseChapterDetails(req.body?.chapterDetails) !== null
  const chapterDetails = hasNewChapters
    ? sanitizeChapters(parseChapterDetails(req.body.chapterDetails))
    : (course.chapterDetails || [])

  let imageUrl = course.imageUrl
  let publicId = course.publicId

  if (banner) {
    const newPublicId = createPublicId('course')
    const uploadedBanner = await uploadImage(banner.buffer, newPublicId)
    imageUrl = uploadedBanner.secure_url
    publicId = uploadedBanner.public_id
  }

  let assetPublicIds = course.assetPublicIds || []

  if (hasNewChapters) {
    await uploadAssetFiles(chapterDetails, assets)
    assetPublicIds = collectAssetPublicIds(chapterDetails)
  }

  await coursesModel.updateOne(
    { _id: course._id },
    {
      $set: {
        ...values,
        programType,
        endDate: values.endDate || null,
        imageUrl,
        publicId,
        chapterDetails,
        assetPublicIds,
        updatedAt: new Date(),
      },
    },
  )

  if (banner && course.publicId) await removeImages([course.publicId], req)

  if (hasNewChapters) {
    const staleAssetIds = (course.assetPublicIds || []).filter(
      (publicId) => !assetPublicIds.includes(publicId),
    )
    await removeImages(staleAssetIds, req)
  }

  res.json({
    course: publicCourse(
      { _id: course._id, ...values, programType, imageUrl, chapterDetails },
      { includeAnswers: true },
    ),
  })
})

export const getCourse = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid course id.' })
  }

  const course = await coursesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' })
  }

  const includeAnswers = await requestIncludesAdminAnswers(req)
  res.json({ course: publicCourse(course, { includeAnswers }) })
})

export const deleteCourse = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid course id.' })
  }

  const course = await coursesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!course) {
    return res.status(404).json({ error: 'Course not found.' })
  }

  await coursesModel.deleteOne({ _id: course._id })
  await removeImages([course.publicId, ...(course.assetPublicIds || [])], req)

  res.json({ ok: true })
})
