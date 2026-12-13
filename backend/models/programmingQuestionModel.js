import { database } from '../database.js'

export const programmingQuestionsModel = database.collection('programmingQuestions')

export const PROGRAMMING_LANGUAGES = ['C', 'C++', 'Java', 'Python', 'JavaScript']
export const PROGRAMMING_DIFFICULTIES = ['Easy', 'Medium', 'Hard']
export const PROGRAMMING_STATUSES = ['active', 'draft']

export function publicProgrammingQuestion(question) {
  if (!question) return null

  return {
    id: String(question._id),
    title: question.title || '',
    statement: question.statement || '',
    marks: Number(question.marks) || 0,
    difficulty: question.difficulty || 'Easy',
    language: question.language || 'C++',
    inputFormat: question.inputFormat || '',
    outputFormat: question.outputFormat || '',
    constraints: question.constraints || '',
    sampleInput: question.sampleInput || '',
    sampleOutput: question.sampleOutput || '',
    explanation: question.explanation || '',
    starterCode: question.starterCode || '',
    status: question.status || 'active',
    createdBy: question.createdBy || '',
    createdAt: question.createdAt ? new Date(question.createdAt).toISOString() : null,
    updatedAt: question.updatedAt ? new Date(question.updatedAt).toISOString() : null,
  }
}
