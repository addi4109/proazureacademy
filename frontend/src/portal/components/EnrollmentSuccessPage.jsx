import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { registerForCourse } from '../lib/executiveTeam.js'
import { getUserRole, normalizeRole } from '../../lib/dashboardRoutes.js'
import ErrorState from './ErrorState.jsx'
import PortalPageLoader from '../../components/PortalPageLoader.jsx'

export default function EnrollmentSuccessPage({ courseId }) {
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }

      setLoading(true)
      setError('')

      registerForCourse(courseId, normalizeRole(getUserRole(currentUser)), currentUser)
        .then((result) => {
          if (!active) return
          if (result.ok) {
            window.location.replace('/my-learnings')
            return
          }
          setError(result.reason || 'Could not complete this enrollment.')
        })
        .catch((requestError) => {
          if (active) setError(requestError?.message || 'Could not register for this course.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [courseId, reloadKey])

  return (
    <main className="enrollment-success">
      <section className="enrollment-success__card">
        {loading ? (
          <PortalPageLoader compact label="Finalizing your enrollment..." />
        ) : error ? (
          <ErrorState
            compact
            title="Enrollment could not be completed"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : (
          <p>Taking you to your learnings...</p>
        )}
      </section>
    </main>
  )
}
