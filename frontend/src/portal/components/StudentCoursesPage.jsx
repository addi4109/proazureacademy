import { useState } from 'react'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'

export default function StudentCoursesPage({
  courses,
  enrolledCourseIds,
  loading,
  error,
  onEnroll,
}) {
  const [searchTerm, setSearchTerm] = useState('')
  const [enrollingId, setEnrollingId] = useState('')
  const normalizedSearch = searchTerm.trim().toLowerCase()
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

  return (
    <section className="student-page-card student-courses-page">
      {loading && <DashboardPageLoader label="Loading courses..." />}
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

      {error && <p className="student-courses-page__message">{error}</p>}
      {loading ? (
        <LoadingSpinner label="Loading courses..." compact />
      ) : !visibleCourses.length ? (
        <div className="student-courses-page__empty" role="status">
          <span className="student-courses-page__empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" />
              <path d="M4 9h16" />
            </svg>
          </span>
          <h3>{normalizedSearch ? 'No matching courses' : 'No assigned courses yet'}</h3>
          <p>
            {normalizedSearch
              ? 'Try changing your search to find an assigned course.'
              : 'Your institute and role do not have any assigned courses yet.'}
          </p>
        </div>
      ) : (
        <>
          <p className="student-courses-page__results">
            Showing {visibleCourses.length} of {courses.length} assigned courses
          </p>
          <div className="student-latest-programs__grid">
            {visibleCourses.map((course) => (
              <article className="student-program-card" key={course.id}>
                <div className="student-program-card__media">
                  <img src={course.imageUrl || facultyProgramImage} alt="" />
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
                    onClick={() => { setEnrollingId(course.id); onEnroll(course) }}
                  >
                    {enrolledCourseIds.includes(course.id) ? 'Enrolled' : enrollingId === course.id ? 'Enrolling...' : 'Enroll Now'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
