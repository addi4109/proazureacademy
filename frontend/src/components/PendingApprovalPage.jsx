import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import loginImage from '../assets/login.jpg'
import { firebaseAuth, isFirebaseConfigured } from '../lib/firebase.js'
import { fetchRegistrationStatus } from '../lib/executiveTeam.js'
import { getDashboardPathForRole, getUserRole } from '../lib/dashboardRoutes.js'
import BackButton from './BackButton.jsx'

export default function PendingApprovalPage() {
  const [user, setUser] = useState(null)

  useEffect(() => {
    if (!isFirebaseConfigured) {
      window.location.replace('/login')
      return undefined
    }

    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }
      setUser(currentUser)
    })
  }, [])

  useEffect(() => {
    if (!user) return undefined

    const role = getUserRole(user)
    let active = true

    async function checkAccess() {
      try {
        const approval = await fetchRegistrationStatus({
          email: user.email || '',
          role,
          name: user.displayName || '',
          firebaseUid: user.uid,
        })
        if (active && approval?.status === 'approved') {
          window.location.replace(getDashboardPathForRole(role))
        }
      } catch {
        // Keep showing the registration success message if the check fails.
      }
    }

    checkAccess()
    const interval = window.setInterval(checkAccess, 5000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [user])

  return (
    <main className="auth-page">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="ProAzure Academy students" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Welcome to ProAzure Academy</h2>
            <p>Your learning journey starts here.</p>
          </div>
        </div>

        <div className="auth-form-panel">
          <article className="pending-approval">
            <div className="register-success__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m8 12.5 2.5 2.5L16 9.5" />
              </svg>
            </div>
            <h2>Registration successful</h2>
            <p>Your account is currently under review. Once it is approved, you will be able to sign in to your dashboard.</p>
            <p className="pending-approval__contact">If you need any assistance in the meantime, please contact us at <a href="mailto:proazureacademy@gmail.com">proazureacademy@gmail.com</a>.</p>
          </article>
        </div>
      </section>
    </main>
  )
}
