import { useEffect, useState } from 'react'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import EmptyState from './EmptyState.jsx'
import ErrorState from './ErrorState.jsx'
import { CourseGridSkeleton } from './PortalSkeleton.jsx'
import useDebouncedValue from '../lib/useDebouncedValue.js'

const PAGE_SIZE = 9

export default function StudentCoursesPage({
  courses,
  enrolledCourseIds,
  loading,
  error,
  onEnroll,
  onRetry,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [enrollingId, setEnrollingId] = useState('')
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE)
  const debouncedSearch = useDebouncedValue(searchTerm, 250)
  const normalizedSearch = debouncedSearch.trim().toLowerCase()
  const visibleCourses = courses.filter((course) => {
    const searchableText = [
      course.title,
      course.description,
      course.domain,
      course.targetRole,
      course.time,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return !normalizedSearch || searchableText.includes(normalizedSearch)
  })

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE)
  }, [debouncedSearch])

  const displayedCourses = visibleCourses.slice(0, visibleLimit)
  const hasMoreCourses = visibleCourses.length > visibleLimit

  return (
    <section className="student-page-card student-courses-page">
      <div className="student-courses-page__header">
        <div>
          <span className="student-program-card__eyebrow">Course Catalog</span>
          <h2>Courses</h2>
          <p>Browse courses assigned to your institute and role.</p>
        </div>
        <label className="student-courses-page__search" htmlFor="student-course-search">
          <span>Search courses</span>
          <input
            id="student-course-search"
            type="search"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            placeholder="Search by title, domain, or role"
          />
        </label>
      </div>

      {loading ? (
        <CourseGridSkeleton count={6} label="Loading courses..." />
      ) : error ? (
        <ErrorState
          title="Courses could not be loaded"
          message={error}
          onRetry={onRetry}
          compact
        />
      ) : !visibleCourses.length ? (
        <EmptyState
          compact
          icon={courses.length ? 'search' : 'courses'}
          title={courses.length ? 'No matching courses' : 'No assigned courses yet'}
          message={
            courses.length
              ? 'Try a different search term to find an assigned course.'
              : 'Your institute and role do not have any assigned courses yet.'
          }
        >
          {courses.length ? (
            <button
              className="student-program-card__button"
              type="button"
              onClick={() => setSearchTerm('')}
            >
              Clear search
            </button>
          ) : null}
        </EmptyState>
      ) : (
        <>
          <p className="student-courses-page__results">
            Showing {displayedCourses.length} of {visibleCourses.length} matching courses
          </p>
          <div className="student-latest-programs__grid">
            {displayedCourses.map((course) => (
              <article className="student-program-card" key={course.id}>
                <div className="student-program-card__media">
                  <img
                    src={course.imageUrl || facultyProgramImage}
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <div className="student-program-card__body">
                  <span className="student-program-card__eyebrow">
                    {course.targetRole || 'Course'}
                  </span>
                  <h4>{course.title}</h4>
                  {course.description && <p>{course.description}</p>}
                  <p className="student-program-card__category">{course.domain}</p>
                  <button
                    className="student-program-card__button"
                    type="button"
                    disabled={enrolledCourseIds.includes(course.id)}
                    onClick={async () => {
                      setEnrollingId(course.id)
                      try {
                        await onEnroll(course)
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
                  </button>
                </div>
              </article>
            ))}
          </div>
          {hasMoreCourses ? (
            <div className="portal-load-more">
              <button
                className="student-program-card__button"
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
  )
}
