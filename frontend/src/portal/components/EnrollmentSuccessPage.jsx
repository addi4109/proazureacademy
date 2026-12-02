import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { fetchCourse, registerForCourse } from '../lib/executiveTeam.js'
import { getUserRole, normalizeRole } from '../../lib/dashboardRoutes.js'

export default function EnrollmentSuccessPage({ courseId }) {
  const [courseTitle, setCourseTitle] = useState('this course')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) {
        setError('Please log in to confirm your enrollment.')
        return
      }
      setError('')
      registerForCourse(courseId, normalizeRole(getUserRole(currentUser)), currentUser)
        .then((result) => {
          if (!result.ok) setError(result.reason)
        })
        .catch((requestError) => {
          setError(requestError?.message || 'Could not register for this course.')
        })
    })
  }, [courseId])

  useEffect(() => {
    let active = true

    fetchCourse(courseId)
      .then((data) => {
        if (active && data.course?.title) setCourseTitle(data.course.title)
      })
      .catch(() => {
        if (active) setCourseTitle('this course')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [courseId])

  return (
    <main className="enrollment-success">
      <section className="enrollment-success__card">
        <span className="enrollment-success__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className="enrollment-success__eyebrow">
          {error ? 'Registration unavailable' : 'Enrollment confirmed'}
        </span>
        <h1>{error ? 'Cannot enroll' : "You're enrolled!"}</h1>
        <p>
          {error ||
            (loading
              ? 'Confirming your enrollment. Please wait a moment.'
              : `You have successfully enrolled in ${courseTitle}. You can access it anytime from My Learnings.`)}
        </p>
        {!error && (
          <>
            <a className="enrollment-success__button" href="/my-learnings">
              Go To My Learnings
            </a>
            <a className="enrollment-success__secondary" href="/courses">
              Browse more courses
            </a>
          </>
        )}
      </section>
    </main>
  )
}
