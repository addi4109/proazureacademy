import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { readTabData, writeTabData } from '../../lib/tabDataCache.js'
import { fetchMyOnlineSessions } from '../lib/executiveTeam.js'
import { getUserRole, normalizeRole } from '../lib/dashboardRoutes.js'
import {
  downloadSessionCalendarEvent,
  enrollInSession,
  loadSessionEnrollments,
} from '../../portal/lib/onlineSessions.js'

const ONLINE_SESSIONS_CACHE = 'faculty-online-sessions'

function formatSessionDate(date, time) {
  if (!date) return ''
  const value = new Date(`${date}T${time || '00:00:00'}`)
  if (Number.isNaN(value.getTime())) return [date, time].filter(Boolean).join(' • ')
  return value.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(time ? { hour: 'numeric', minute: '2-digit' } : {}),
  })
}

export default function OnlineSessionsPage() {
  const cached = readTabData(ONLINE_SESSIONS_CACHE)
  const [sessions, setSessions] = useState(cached?.sessions || [])
  const [enrolledIds, setEnrolledIds] = useState(() => loadSessionEnrollments())
  const [loading, setLoading] = useState(!cached)
  const [loadError, setLoadError] = useState(cached?.loadError || '')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      const role = normalizeRole(getUserRole(currentUser))
      setEnrolledIds(loadSessionEnrollments(currentUser))

      if (!currentUser) {
        setSessions([])
        setLoadError('Please log in to view online sessions.')
        setLoading(false)
        return
      }

      const tabData = readTabData(ONLINE_SESSIONS_CACHE, currentUser)
      if (tabData) {
        setSessions(tabData.sessions || [])
        setLoadError(tabData.loadError || '')
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError('')
      fetchMyOnlineSessions(role, currentUser)
        .then((data) => {
          if (!active) return
          const nextSessions = data.sessions || []
          setSessions(nextSessions)
          setLoadError(data.reason || '')
          writeTabData(
            ONLINE_SESSIONS_CACHE,
            { sessions: nextSessions, loadError: data.reason || '' },
            currentUser,
          )
        })
        .catch((requestError) => {
          if (!active) return
          setSessions([])
          setLoadError(requestError?.message || 'Could not load online sessions.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  function handleEnroll(session) {
    const nextEnrollments = enrollInSession(session.id, firebaseAuth.currentUser)
    setEnrolledIds(nextEnrollments)

    const calendarAdded = downloadSessionCalendarEvent(session)
    setMessage(
      calendarAdded
        ? `Enrolled successfully. Calendar reminder downloaded for ${formatSessionDate(session.date, session.time)}.`
        : 'Enrolled successfully.',
    )
  }

  return (
    <section className="student-page-card student-sessions-page">
      {loading && <DashboardPageLoader label="Loading online sessions..." />}
      <div className="student-sessions-page__header">
        <span className="student-program-card__eyebrow">Live Learning</span>
        <h2>Online Sessions</h2>
        <p>Join live online sessions from ProAzure Academy.</p>
      </div>

      {message && (
        <p className="student-session-notice" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <LoadingSpinner label="Loading online sessions..." />
      ) : loadError ? (
        <div className="student-learnings-empty">
          <h3>Online sessions unavailable</h3>
          <p>{loadError}</p>
        </div>
      ) : sessions.length ? (
        <div className="student-latest-programs__grid">
          {sessions.map((session) => (
            <article className="student-program-card student-session-card" key={session.id}>
              <div className="student-program-card__media">
                <img src={session.banner || facultyProgramImage} alt="" />
              </div>
              <div className="student-program-card__body">
                <h4>{session.title}</h4>
                {session.description && <p>{session.description}</p>}
                <p className="student-session-card__date">
                  {formatSessionDate(session.date, session.time)}
                </p>
                <div className="student-session-card__actions">
                  <button
                    className={`student-program-card__button student-session-card__enroll${
                      enrolledIds.includes(session.id) ? ' student-session-card__enrolled' : ''
                    }`}
                    type="button"
                    onClick={() => handleEnroll(session)}
                    disabled={enrolledIds.includes(session.id)}
                  >
                    {enrolledIds.includes(session.id) ? 'Enrolled' : 'Enroll Now'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="student-learnings-empty">
          <h3>No online sessions yet</h3>
          <p>No online sessions are available yet.</p>
        </div>
      )}
    </section>
  )
}
