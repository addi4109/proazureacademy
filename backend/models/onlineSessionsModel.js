import { database } from '../database.js'

export const onlineSessionsModel = database.collection('onlineSessions')

export function publicOnlineSession(session) {
  const assignments = Array.isArray(session.assignments)
    ? session.assignments
    : session.instituteId && session.role
      ? [
          {
            instituteId: session.instituteId,
            instituteName: session.instituteName,
            role: session.role,
          },
        ]
      : []

  return {
    id: session._id.toString(),
    title: String(session.title || ''),
    banner: String(session.banner || ''),
    description: String(session.description || ''),
    date: String(session.date || ''),
    time: String(session.time || ''),
    meetingLink: String(session.meetingLink || ''),
    instituteId: String(session.instituteId || ''),
    instituteName: String(session.instituteName || ''),
    role: String(session.role || ''),
    assignments: assignments.map((assignment) => ({
      instituteId: String(assignment.instituteId || ''),
      instituteName: String(assignment.instituteName || ''),
      role: String(assignment.role || ''),
    })),
    createdAt: session.createdAt || null,
  }
}
