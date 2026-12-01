import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { firebaseAuth } from '../lib/firebase.js'
import { fetchRegistrationStatus, loadProfileFromDb } from '../lib/executiveTeam.js'
import { getAccountId } from '../lib/userData.js'
import { getUserRole, normalizeRole } from '../lib/dashboardRoutes.js'
import LoadingSpinner from './LoadingSpinner.jsx'

// Faculty portal. Login is shared with the student portal at `/login`; a
// `Faculty` role lands here at `/dashboard/faculty`. Backend: `proazure-backend`
// (single shared `backend/`), Firebase Admin verifies the token, `/approvals`
// `role:"Faculty" status:"approved"` gates access.
export default function FacultyDashboard() {
  const [user, setUser] = useState(firebaseAuth.currentUser)
  const [profile, setProfile] = useState(null)
  const [approval, setApproval] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, async (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }
      if (!currentUser.emailVerified) {
        window.location.replace('/login')
        return
      }

      const role = normalizeRole(getUserRole(currentUser))
      if (role !== 'Faculty') {
        // Not a faculty account; route to its own portal.
        const target = role === 'Student' ? '/dashboard' : '/dashboard/institutions-educators'
        window.location.replace(target)
        return
      }

      try {
        const [approvalResult, savedProfile] = await Promise.all([
          fetchRegistrationStatus({ role: 'Faculty' }).catch(() => null),
          loadProfileFromDb(getAccountId(currentUser)).catch(() => null),
        ])

        if (approvalResult && approvalResult.status !== 'approved') {
          window.location.replace('/pending-approval')
          return
        }

        setApproval(approvalResult?.approval || null)
        setProfile(savedProfile || null)
        setUser(currentUser)
      } catch (requestError) {
        setError(requestError?.message || 'Could not load faculty portal.')
      } finally {
        setLoading(false)
      }
    })

    return () => unsubscribe()
  }, [])

  async function handleSignOut() {
    await signOut(firebaseAuth).catch(() => undefined)
    window.location.replace('/login')
  }

  if (loading) return <LoadingSpinner label="Loading faculty portal..." />

  return (
    <main className="auth-page">
      <section className="auth-card" style={{ maxWidth: 720, margin: '2rem auto', padding: '1.5rem' }}>
        <header>
          <p className="auth-visual__eyebrow">ProAzure Academy</p>
          <h1>Faculty Portal</h1>
          <p>Welcome back{user?.displayName ? `, ${user.displayName}` : ''}. Signed in as {user?.email}.</p>
        </header>

        {error && <p className="contact-form__error" role="alert">{error}</p>}

        <dl className="faculty-profile">
          <div><dt>Role</dt><dd>Faculty</dd></div>
          <div><dt>Approval</dt><dd>{approval?.status || 'approved'}</dd></div>
          <div><dt>Institute</dt><dd>{approval?.instituteName || profile?.instituteName || '—'}</dd></div>
          <div><dt>Name</dt><dd>{profile?.name || user?.displayName || '—'}</dd></div>
        </dl>

        <nav aria-label="Faculty portal">
          <ul>
            <li><a href="/dashboard/faculty">Faculty Dashboard</a></li>
            <li><a href="/courses">Courses</a></li>
            <li><a href="/my-learnings">My Learnings</a></li>
          </ul>
        </nav>

        <button type="button" className="contact-submit auth-submit" onClick={handleSignOut}>
          Sign out
        </button>
      </section>
    </main>
  )
}
