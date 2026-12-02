import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { registerForCourse } from '../lib/executiveTeam.js'
import { getUserRole, normalizeRole } from '../../lib/dashboardRoutes.js'

export default function EnrollmentSuccessPage({ courseId }) {
  const [error, setError] = useState('')

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }

      registerForCourse(courseId, normalizeRole(getUserRole(currentUser)), currentUser)
        .then((result) => {
          if (result.ok) {
            window.location.replace('/my-learnings')
            return
          }
          setError(result.reason)
        })
        .catch((requestError) => {
          setError(requestError?.message || 'Could not register for this course.')
        })
    })
  }, [courseId])

  return (
    <main className="enrollment-success">
      <section className="enrollment-success__card">
        <p>{error || 'Finalizing your enrollment...'}</p>
        {error && (
          <a className="enrollment-success__secondary" href="/courses">
            Back to courses
          </a>
        )}
      </section>
    </main>
  )
}
