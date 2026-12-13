import { database } from '../database.js'

export const courseAssignmentsModel = database.collection('courseAssignments')

export function publicCourseAssignment(assignment) {
  return {
    id: assignment._id.toString(),
    courseId: String(assignment.courseId || ''),
    courseTitle: String(assignment.courseTitle || ''),
    instituteId: String(assignment.instituteId || ''),
    instituteName: String(assignment.instituteName || ''),
    role: String(assignment.role || ''),
    startDate: String(assignment.startDate || ''),
    endDate: String(assignment.endDate || ''),
    createdAt: assignment.createdAt ? new Date(assignment.createdAt).toISOString() : '',
    updatedAt: assignment.updatedAt ? new Date(assignment.updatedAt).toISOString() : '',
  }
}
