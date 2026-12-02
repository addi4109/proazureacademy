import { firebaseAuth } from '../../lib/firebase.js'
import { getScopedStorageKey, loadJson, saveJson } from '../../lib/userData.js'

const ONLINE_SESSIONS_KEY = 'proazure-online-sessions'
const SESSION_ENROLLMENTS_KEY = 'proazure-session-enrollments'

export function loadOnlineSessions() {
  try {
    const stored = JSON.parse(window.localStorage.getItem(ONLINE_SESSIONS_KEY) || '[]')
    return Array.isArray(stored) ? stored : []
  } catch {
    return []
  }
}

export function saveOnlineSessions(sessions) {
  try {
    window.localStorage.setItem(ONLINE_SESSIONS_KEY, JSON.stringify(sessions))
  } catch {
    return sessions
  }
  return sessions
}

export function addOnlineSession(session) {
  const sessions = loadOnlineSessions()
  return saveOnlineSessions([{ ...session, id: `session-${Date.now()}` }, ...sessions])
}

export function removeOnlineSession(id) {
  return saveOnlineSessions(loadOnlineSessions().filter((session) => session.id !== id))
}

export function loadSessionEnrollments(user = firebaseAuth.currentUser) {
  const stored = loadJson(getScopedStorageKey(SESSION_ENROLLMENTS_KEY, user), [])
  return Array.isArray(stored) ? stored : []
}

export function enrollInSession(sessionId, user = firebaseAuth.currentUser) {
  if (!sessionId) return loadSessionEnrollments(user)

  const enrollments = loadSessionEnrollments(user)
  if (enrollments.includes(sessionId)) return enrollments

  const nextEnrollments = [...enrollments, sessionId]
  saveJson(getScopedStorageKey(SESSION_ENROLLMENTS_KEY, user), nextEnrollments)
  return nextEnrollments
}

function escapeIcsText(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;')
}

function getSessionStartDate(session) {
  if (!session?.date) return null

  const value = new Date(`${session.date}T${session.time || '09:00:00'}`)
  if (Number.isNaN(value.getTime())) return null
  return value
}

function toIcsStamp(value) {
  return value.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

export function downloadSessionCalendarEvent(session) {
  const start = getSessionStartDate(session)
  if (!start) return false

  const end = new Date(start.getTime() + 60 * 60 * 1000)
  const title = session.title || 'ProAzure Academy Online Session'
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ProAzure Academy//Online Sessions//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${session.id || `session-${start.getTime()}`}@proazureacademy`,
    `DTSTAMP:${toIcsStamp(new Date())}`,
    `DTSTART:${toIcsStamp(start)}`,
    `DTEND:${toIcsStamp(end)}`,
    `SUMMARY:${escapeIcsText(title)}`,
    `DESCRIPTION:${escapeIcsText(session.description || 'Online session from ProAzure Academy.')}`,
    'LOCATION:Online',
    'BEGIN:VALARM',
    'TRIGGER;RELATED=START:PT0M',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(`${title} starts now`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]

  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)

  return true
}
