import { database } from '../database.js'

export const coursesModel = database.collection('courses')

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
    imageUrl: course.imageUrl,
    chapterDetails: includeAnswers ? chapterDetails : stripAnswerFields(chapterDetails),
  }
}
