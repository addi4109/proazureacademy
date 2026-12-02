import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import {
  fetchAssignedCourseIds,
  fetchCourses,
  registerForCourse,
  syncLearningState,
} from '../lib/executiveTeam.js'
import { getUserRole, normalizeRole } from '../../lib/dashboardRoutes.js'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'

export default function CoursesPage() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([])
  const [assignedCourseIds, setAssignedCourseIds] = useState([])
  const [assignedReason, setAssignedReason] = useState('')
  const [assignedLoading, setAssignedLoading] = useState(true)

  useEffect(() => {
    let active = true

    fetchCourses()
      .then((data) => {
        if (active) setCourses(data.courses || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message || 'Could not load courses.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    let latestRequestId = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      const requestId = ++latestRequestId
      setEnrolledCourseIds([])

      if (!currentUser) {
        setAssignedCourseIds([])
        setAssignedReason('Please log in to see courses assigned to your institute and role.')
        setAssignedLoading(false)
        return
      }

      syncLearningState(currentUser)
        .then((learning) => {
          if (!active || requestId !== latestRequestId) return
          setEnrolledCourseIds(
            Array.isArray(learning?.enrolledCourseIds)
              ? learning.enrolledCourseIds.map(String)
              : [],
          )
        })
        .catch(() => {
          if (active && requestId === latestRequestId) setEnrolledCourseIds([])
        })

      setAssignedLoading(true)
      setAssignedReason('')
      fetchAssignedCourseIds(normalizeRole(getUserRole(currentUser)), currentUser)
        .then((data) => {
          if (!active || requestId !== latestRequestId) return
          setAssignedCourseIds(data.assignedCourseIds || [])
          setAssignedReason(data.reason || '')
        })
        .catch((requestError) => {
          if (!active || requestId !== latestRequestId) return
          setAssignedCourseIds([])
          setAssignedReason(requestError?.message || 'Could not verify course assignments.')
        })
        .finally(() => {
          if (active && requestId === latestRequestId) setAssignedLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const assignedCourseIdSet = new Set(assignedCourseIds.map(String))
  const assignedCourses = courses.filter((course) => assignedCourseIdSet.has(String(course.id)))
  const roles = [
    'All',
    ...new Set(assignedCourses.map((course) => normalizeRole(course.targetRole)).filter(Boolean)),
  ]
  const normalizedSearch = searchTerm.trim().toLowerCase()
  const visibleCourses = assignedCourses.filter((course) => {
    const targetRole = normalizeRole(course.targetRole)
    const matchesRole = roleFilter === 'All' || targetRole === roleFilter
    const searchableText = [
      course.title,
      course.description,
      course.domain,
      targetRole,
      course.time,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return matchesRole && (!normalizedSearch || searchableText.includes(normalizedSearch))
  })

  const emptyTitle = assignedReason
    ? 'Courses unavailable'
    : !assignedCourses.length
      ? 'No assigned courses yet'
      : 'No matching courses'
  const emptyMessage =
    assignedReason ||
    (!assignedCourses.length
      ? 'Your institute and role do not have any assigned courses yet.'
      : 'Try changing your search or role filter.')

  return (
    <main className="courses-page">
      <section className="courses-page__hero">
        <div className="courses-page__hero-copy">
          <span className="courses-page__eyebrow">ProAzure Academy</span>
          <h1>Courses</h1>
          <p>Explore courses assigned to your institute and role.</p>
        </div>
      </section>

      <section className="courses-page__body">
        <div className="courses-page__toolbar">
          <label className="courses-page__search" htmlFor="course-search">
            <span className="courses-page__search-label">Search courses</span>
            <input
              id="course-search"
              type="search"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by title, domain, or role"
            />
          </label>
          <div className="courses-page__filters" role="group" aria-label="Filter courses by role">
            {roles.map((role) => (
              <button
                className={`courses-page__filter${roleFilter === role ? ' courses-page__filter--active' : ''}`}
                key={role}
                type="button"
                onClick={() => setRoleFilter(role)}
              >
                {role}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="courses-page__message courses-page__message--error">{error}</p>}
        {loading || assignedLoading ? (
          <p className="courses-page__message">Loading courses...</p>
        ) : !visibleCourses.length ? (
          <div className="courses-page__empty" role="status">
            <span className="courses-page__empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" />
                <path d="M4 9h16" />
              </svg>
            </span>
            <h2>{emptyTitle}</h2>
            <p>{emptyMessage}</p>
          </div>
        ) : (
          <>
            <p className="courses-page__results">
              Showing {visibleCourses.length} of {assignedCourses.length} assigned courses
            </p>
          <div className="courses-page__grid">
            {visibleCourses.map((course) => (
              <article className="courses-page__card" key={course.id}>
                <div className="courses-page__card-media">
                  <img src={course.imageUrl || facultyProgramImage} alt="" />
                </div>
                <div className="courses-page__card-body">
                  <span className="courses-page__card-eyebrow">{course.targetRole || 'Course'}</span>
                  <h2>{course.title}</h2>
                  <p>{course.description}</p>
                  <div className="courses-page__card-meta">
                    <span>{course.domain}</span>
                    <span>{course.chapters} chapters</span>
                    <span>{course.time}</span>
                  </div>
                  <a
                    className={`courses-page__button${
                      enrolledCourseIds.includes(course.id) ? ' courses-page__button--enrolled' : ''
                    }`}
                    href={`/enrollment-success/${encodeURIComponent(course.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-disabled={enrolledCourseIds.includes(course.id)}
                    onClick={async (event) => {
                      event.preventDefault()
                      if (enrolledCourseIds.includes(course.id)) return

                      try {
                        const result = await registerForCourse(
                          course.id,
                          normalizeRole(getUserRole(firebaseAuth.currentUser)),
                          firebaseAuth.currentUser,
                        )
                        if (!result.ok) {
                          window.alert(result.reason)
                          return
                        }
                        setEnrolledCourseIds(result.enrolledCourseIds)
                        window.open(
                          `/enrollment-success/${encodeURIComponent(course.id)}`,
                          '_blank',
                          'noopener,noreferrer',
                        )
                      } catch (requestError) {
                        window.alert(requestError?.message || 'Could not register for this course.')
                      }
                    }}
                  >
                    {enrolledCourseIds.includes(course.id) ? 'Enrolled' : 'Enroll Now'}
                  </a>
                </div>
              </article>
            ))}
          </div>
          </>
        )}
      </section>
    </main>
  )
}
