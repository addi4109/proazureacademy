import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import FacultyEmptyState from './FacultyEmptyState.jsx'
import FacultyErrorState from './FacultyErrorState.jsx'
import { FacultySessionsSkeleton } from './FacultySkeleton.jsx'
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
  const [authRequired, setAuthRequired] = useState(false)
  const [message, setMessage] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [visibleLimit, setVisibleLimit] = useState(6)

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      const role = normalizeRole(getUserRole(currentUser))
      setEnrolledIds(loadSessionEnrollments(currentUser))

      if (!currentUser) {
        setSessions([])
        setLoadError('')
        setAuthRequired(true)
        setLoading(false)
        return
      }

      setAuthRequired(false)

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
  }, [reloadKey])

  const displayedSessions = sessions.slice(0, visibleLimit)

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
      {(loading || authRequired || loadError || sessions.length > 0) && (
        <div className="student-sessions-page__header">
          <span className="student-program-card__eyebrow">Live Learning</span>
          <h2>Online Sessions</h2>
          <p>Join live online sessions from ProAzure Academy.</p>
        </div>
      )}

      {message && (
        <p className="student-session-notice" role="status">
          {message}
        </p>
      )}

      {loading ? (
        <FacultySessionsSkeleton count={3} />
      ) : authRequired ? (
        <FacultyErrorState
          compact
          title="Sign in required"
          message="Your session has ended. Sign in again to view online sessions."
        />
      ) : loadError ? (
        <FacultyErrorState
          compact
          title="Online sessions could not be loaded"
          message={loadError}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      ) : sessions.length ? (
        <div className="student-latest-programs__grid">
          {displayedSessions.map((session) => (
            <article className="student-program-card student-session-card" key={session.id}>
              <div className="student-program-card__media">
                <img
                  src={session.banner || facultyProgramImage}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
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
          {sessions.length > visibleLimit ? (
            <div className="portal-load-more">
              <button
                className="student-program-card__button"
                type="button"
                onClick={() => setVisibleLimit((limit) => limit + 6)}
              >
                Load more sessions
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <FacultyEmptyState
          compact
          icon="sessions"
          title="No online sessions yet"
          message="New live learning sessions will appear here when they are scheduled."
        />
      )}
    </section>
  )
}
