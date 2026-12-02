import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { fetchCourses, syncLearningState } from '../lib/executiveTeam.js'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import EmptyState from './EmptyState.jsx'
import ErrorState from './ErrorState.jsx'
import { CourseGridSkeleton } from './PortalSkeleton.jsx'

function getCompletionPercentage(course, progress) {
  const chapterCount =
    Array.isArray(course?.chapterDetails) && course.chapterDetails.length
      ? course.chapterDetails.length
      : Number(course?.chapters) || 0
  if (!chapterCount) return 0

  if (typeof progress === 'number' && Number.isFinite(progress)) {
    return Math.max(0, Math.min(100, Math.round(progress)))
  }

  if (!progress || typeof progress !== 'object') return 0

  const reported = Number(progress.percentage ?? progress.completion)
  if (Number.isFinite(reported)) return Math.max(0, Math.min(100, Math.round(reported)))

  const completed = Array.isArray(progress.completedChapters) ? progress.completedChapters.length : 0
  return Math.min(100, Math.round((completed / chapterCount) * 100))
}

export default function MyLearningsPage() {
  const [courses, setCourses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    let latestLoad = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      const loadId = ++latestLoad
      setLoading(true)
      setError('')
      setCourses([])

      if (!currentUser) {
        setLoading(false)
        return
      }

      Promise.all([syncLearningState(currentUser), fetchCourses()])
        .then(([learning, data]) => {
          if (!active || loadId !== latestLoad) return null
          const enrolledIds = Array.isArray(learning?.enrolledCourseIds)
            ? learning.enrolledCourseIds.map(String)
            : []
          if (!enrolledIds.length) return []

          const coursesById = new Map((data.courses || []).map((course) => [String(course.id), course]))
          const progressByCourseId = learning?.progressByCourseId || {}

          return enrolledIds
            .map((id) => {
              const course = coursesById.get(String(id))
              if (!course) return null
              const progress = progressByCourseId[id] ?? progressByCourseId[String(id)]
              return { ...course, progress }
            })
            .filter(Boolean)
        })
        .then((nextCourses) => {
          if (!active || loadId !== latestLoad) return
          setCourses(Array.isArray(nextCourses) ? nextCourses : [])
        })
        .catch((requestError) => {
          if (active && loadId === latestLoad) {
            setError(requestError.message || 'Could not load your learnings.')
          }
        })
        .finally(() => {
          if (active && loadId === latestLoad) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [reloadKey])

  function handleRetry() {
    setReloadKey((key) => key + 1)
  }

  return (
    <main className="my-learnings">
      <section className="my-learnings__hero">
        <div className="my-learnings__hero-copy">
          <span className="my-learnings__eyebrow">Student Portal</span>
          <h1>My Learnings</h1>
          <p>All the courses you have enrolled in, in one place.</p>
        </div>
      </section>

      <section className="my-learnings__body">
        <div className="my-learnings__panel">
          <div className="my-learnings__panel-header">
            <span className="my-learnings__panel-kicker">Course Library</span>
            <h2>Enrolled Courses</h2>
            <p>Continue where you left off and keep building your skills.</p>
          </div>
        {loading ? (
          <CourseGridSkeleton count={4} label="Loading your learnings..." />
        ) : error ? (
          <ErrorState
            title="Your learnings could not be loaded"
            message={error}
            onRetry={handleRetry}
          />
        ) : !courses.length ? (
          <EmptyState
            icon="learnings"
            title="No enrolled courses yet"
            message="Browse the course catalog and enroll in a course to see it here."
          >
            <a className="my-learnings__button" href="/courses">Browse Courses</a>
          </EmptyState>
        ) : (
          <div className="my-learnings__grid">
            {courses.map((course) => {
              const completion = getCompletionPercentage(course, course.progress)

              return (
                <article className="my-learnings__card" key={course.id}>
                  <div className="my-learnings__card-media">
                    <img
                      src={course.imageUrl || facultyProgramImage}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                  <div className="my-learnings__card-body">
                    <span className="my-learnings__card-eyebrow">{course.targetRole || 'Course'}</span>
                    <h2>{course.title}</h2>
                    <p>{course.description}</p>
                    <div className="my-learnings__card-meta">
                      <span>{course.domain}</span>
                      <span>{course.chapters} chapters</span>
                      <span>{course.time}</span>
                    </div>
                    <div className="my-learnings__progress">
                      <div className="my-learnings__progress-meta">
                        <span>Course completion</span>
                        <strong>{completion}%</strong>
                      </div>
                      <div className="my-learnings__progress-track">
                        <div
                          className="my-learnings__progress-bar"
                          style={{ width: `${completion}%` }}
                        />
                      </div>
                    </div>
                    <a
                      className="my-learnings__button"
                      href={
                        completion >= 100
                          ? `/certificate/${encodeURIComponent(course.id)}`
                          : `/courses/${encodeURIComponent(course.id)}${completion === 0 ? '?welcome=1' : ''}`
                      }
                    >
                      {completion >= 100
                        ? 'View Certificate'
                        : completion === 0
                          ? 'Start Course'
                          : 'Continue Learning'}
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        )}
        </div>
      </section>
    </main>
  )
}


