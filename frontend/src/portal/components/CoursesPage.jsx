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
import EmptyState from './EmptyState.jsx'
import ErrorState from './ErrorState.jsx'
import { CourseGridSkeleton } from './PortalSkeleton.jsx'
import useDebouncedValue from '../lib/useDebouncedValue.js'

const PAGE_SIZE = 9

export default function CoursesPage() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [roleFilter, setRoleFilter] = useState('All')
  const [searchTerm, setSearchTerm] = useState('')
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([])
  const [assignedCourseIds, setAssignedCourseIds] = useState([])
  const [assignedReason, setAssignedReason] = useState('')
  const [assignedError, setAssignedError] = useState('')
  const [assignedLoading, setAssignedLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE)
  const [enrollingId, setEnrollingId] = useState('')
  const debouncedSearch = useDebouncedValue(searchTerm, 250)

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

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
  }, [reloadKey])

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
      setAssignedError('')
      fetchAssignedCourseIds(normalizeRole(getUserRole(currentUser)), currentUser)
        .then((data) => {
          if (!active || requestId !== latestRequestId) return
          setAssignedCourseIds(data.assignedCourseIds || [])
          setAssignedReason(data.reason || '')
        })
        .catch((requestError) => {
          if (!active || requestId !== latestRequestId) return
          setAssignedCourseIds([])
          setAssignedError(requestError?.message || 'Could not verify course assignments.')
        })
        .finally(() => {
          if (active && requestId === latestRequestId) setAssignedLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [reloadKey])

  const assignedCourseIdSet = new Set(assignedCourseIds.map(String))
  const assignedCourses = courses.filter((course) => assignedCourseIdSet.has(String(course.id)))
  const roles = [
    'All',
    ...new Set(assignedCourses.map((course) => normalizeRole(course.targetRole)).filter(Boolean)),
  ]
  const normalizedSearch = debouncedSearch.trim().toLowerCase()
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

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE)
  }, [debouncedSearch, roleFilter])

  const displayedCourses = visibleCourses.slice(0, visibleLimit)
  const hasMoreCourses = visibleCourses.length > visibleLimit
  const loadError = error || assignedError

  function handleRetry() {
    setReloadKey((key) => key + 1)
  }

  function clearFilters() {
    setSearchTerm('')
    setRoleFilter('All')
  }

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

        {loading || assignedLoading ? (
          <CourseGridSkeleton count={6} label="Loading courses..." />
        ) : loadError ? (
          <ErrorState
            title="Courses could not be loaded"
            message={loadError}
            onRetry={handleRetry}
          />
        ) : assignedReason && !assignedCourses.length ? (
          <EmptyState
            icon="courses"
            title="Courses unavailable"
            message={assignedReason}
          />
        ) : !visibleCourses.length ? (
          <EmptyState
            icon={assignedCourses.length ? 'search' : 'courses'}
            title={assignedCourses.length ? 'No matching courses' : 'No assigned courses yet'}
            message={
              assignedCourses.length
                ? 'Try a different search term or role filter.'
                : 'Your institute and role do not have any assigned courses yet.'
            }
          >
            {assignedCourses.length ? (
              <button className="courses-page__filter" type="button" onClick={clearFilters}>
                Clear filters
              </button>
            ) : null}
          </EmptyState>
        ) : (
          <>
            <p className="courses-page__results">
              Showing {displayedCourses.length} of {visibleCourses.length} matching courses
            </p>
          <div className="courses-page__grid">
            {displayedCourses.map((course) => (
              <article className="courses-page__card" key={course.id}>
                <div className="courses-page__card-media">
                  <img
                    src={course.imageUrl || facultyProgramImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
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
                    href="/my-learnings"
                    aria-disabled={
                      enrolledCourseIds.includes(course.id) || enrollingId === course.id
                    }
                    onClick={async (event) => {
                      event.preventDefault()
                      if (enrolledCourseIds.includes(course.id) || enrollingId === course.id) return

                      setEnrollingId(course.id)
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
                        window.location.assign('/my-learnings')
                      } catch (requestError) {
                        window.alert(requestError?.message || 'Could not register for this course.')
                      } finally {
                        setEnrollingId('')
                      }
                    }}
                  >
                    {enrolledCourseIds.includes(course.id)
                      ? 'Enrolled'
                      : enrollingId === course.id
                        ? 'Enrolling...'
                        : 'Enroll Now'}
                  </a>
                </div>
              </article>
            ))}
          </div>
            {hasMoreCourses ? (
              <div className="portal-load-more">
                <button
                  className="courses-page__button"
                  type="button"
                  onClick={() => setVisibleLimit((limit) => limit + PAGE_SIZE)}
                >
                  Load more courses
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>
    </main>
  )
}
