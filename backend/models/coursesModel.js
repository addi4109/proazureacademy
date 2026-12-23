import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const coursesModel = database.collection('courses')

function rewriteCourseBlocks(blocks) {
  if (!Array.isArray(blocks)) return blocks
  return blocks.map((block) => {
    if (!block || typeof block !== 'object') return block
    const url = imageUrlForKey(block.publicId || block.url)
    return { ...block, url }
  })
}

function rewriteCourseImageUrls(chapterDetails) {
  if (!Array.isArray(chapterDetails)) return chapterDetails
  return chapterDetails.map((chapter) => {
    if (!chapter || typeof chapter !== 'object') return chapter
    return {
      ...chapter,
      blocks: rewriteCourseBlocks(chapter.blocks),
      sections: Array.isArray(chapter.sections)
        ? chapter.sections.map((section) => ({
            ...section,
            blocks: rewriteCourseBlocks(section?.blocks),
          }))
        : chapter.sections,
    }
  })
}

const answerKeys = new Set(['answerIndex', 'correct', 'correctAnswer', 'testCases'])

export function stripAnswerFields(value) {
  if (Array.isArray(value)) return value.map((item) => stripAnswerFields(item))
  if (!value || typeof value !== 'object') return value

  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !answerKeys.has(key))
      .map(([key, item]) => [key, stripAnswerFields(item)]),
  )
}

export function publicCourse(course, options = {}) {
  const includeAnswers = options === true || options?.includeAnswers === true
  // List responses skip chapter content. Detail responses keep it.
  const includeChapters = options?.includeChapters !== false
  const chapterDetails = Array.isArray(course.chapterDetails) ? course.chapterDetails : []

  return {
    id: course._id.toString(),
    title: course.title,
    description: course.description,
    domain: course.domain,
    targetRole: course.targetRole,
    programType: course.programType === 'faculty-program' ? 'faculty-program' : 'course',
    chapters: course.chapters,
    time: course.time,
    startDate: course.startDate,
    endDate: course.endDate || '',
    imageUrl: imageUrlForKey(course.publicId || course.imageUrl),
    ...(includeChapters
      ? {
          chapterDetails: includeAnswers
            ? rewriteCourseImageUrls(chapterDetails)
            : stripAnswerFields(rewriteCourseImageUrls(chapterDetails)),
        }
      : {}),
  }
}
