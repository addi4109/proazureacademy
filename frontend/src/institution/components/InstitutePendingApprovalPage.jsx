import { useEffect, useState } from 'react'
import { onAuthStateChanged, reload, sendEmailVerification, signOut } from 'firebase/auth'
import loginImage from '../assets/login.jpg'
import { firebaseAuth } from '../lib/firebase.js'
import { APPROVAL_STATES, checkInstituteAccess } from '../lib/institutionAccess.js'
import { clearUserSessionStorage } from '../lib/dashboardRoutes.js'

const STATUS_MESSAGES = {
  [APPROVAL_STATES.pending]:
    'Your institute registration has been submitted and is waiting for approval from the ProAzure Academy team.',
  [APPROVAL_STATES.rejected]:
    'Your institute registration was not approved. Please contact proazureacademy@gmail.com for more information.',
  [APPROVAL_STATES.deactivated]:
    'This institute account has been deactivated. Please contact ProAzure Academy support to restore access.',
  [APPROVAL_STATES.notInstitute]:
    'This account is not registered as an institution. Sign out and use the main ProAzure Academy login for other roles.',
  [APPROVAL_STATES.error]:
    'We could not check your approval status right now. Please try again in a moment.',
}

export default function InstitutePendingApprovalPage() {
  const [user, setUser] = useState(null)
  const [state, setState] = useState(APPROVAL_STATES.pending)
  const [checking, setChecking] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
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

    let active = true

    async function refreshStatus() {
      if (!active) return
      const result = await checkInstituteAccess()
      if (!active) return

      if (result.state === APPROVAL_STATES.approved) {
        window.location.replace('/')
        return
      }

      setState(result.state)
    }

    refreshStatus()
    const interval = window.setInterval(refreshStatus, 5000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [user])

  async function handleCheckNow() {
    setChecking(true)
    setMessage('')
    try {
      const result = await checkInstituteAccess()
      if (result.state === APPROVAL_STATES.approved) {
        window.location.replace('/')
        return
      }
      setState(result.state)
      setMessage('Status checked. We will keep watching for updates.')
    } finally {
      setChecking(false)
    }
  }

  async function handleResendVerification() {
    if (!user) return
    setMessage('')
    try {
      await sendEmailVerification(user)
      setMessage('A new verification link has been sent to your email address.')
    } catch (error) {
      setMessage(error?.message || 'Could not resend the verification link.')
    }
  }

  async function handleSignOut() {
    try {
      await signOut(firebaseAuth)
    } catch {
      // Still clear local session state even if remote sign-out fails.
    }
    clearUserSessionStorage()
    window.location.replace('/login')
  }

  async function handleRecheckVerification() {
    if (!user) return
    setMessage('')
    try {
      await reload(user)
      if (user.emailVerified) {
        setMessage('Your email is verified.')
        // Refresh the ID token so email_verified reflects the latest state.
        await user.getIdToken(true).catch(() => undefined)
        await handleCheckNow()
      } else {
        setMessage('Your email is not verified yet. Please open the link we emailed you.')
      }
    } catch (error) {
      setMessage(error?.message || 'Could not check verification right now.')
    }
  }

  const emailVerified = Boolean(user?.emailVerified)
  const isApproved = state === APPROVAL_STATES.approved

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Institutions &amp; Educators Portal</h2>
            <p>Your institute dashboard opens automatically as soon as access is approved.</p>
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

            {!emailVerified ? (
              <>
                <h2>Verify your email</h2>
                <p>
                  We sent a verification link to{' '}
                  <strong className="pending-approval__email">{user?.email}</strong>. Open it to
                  activate your account.
                </p>
                <div className="pending-approval__actions">
                  <button
                    className="contact-submit auth-submit"
                    type="button"
                    onClick={handleRecheckVerification}
                  >
                    I&apos;ve verified my email
                  </button>
                  <button
                    className="auth-switch"
                    type="button"
                    onClick={handleResendVerification}
                  >
                    Resend verification link
                  </button>
                </div>
              </>
            ) : (
              <>
                <h2>{isApproved ? 'Access approved' : 'Registration submitted'}</h2>
                <p>
                  {isApproved
                    ? 'Your institute account is approved. Opening your dashboard...'
                    : STATUS_MESSAGES[state]}
                </p>
                <p className="pending-approval__email">{user?.email}</p>
                <div className="pending-approval__actions">
                  <button
                    className="contact-submit auth-submit"
                    type="button"
                    onClick={handleCheckNow}
                    disabled={checking}
                  >
                    {checking ? 'Checking...' : 'Check status now'}
                  </button>
                  <button className="auth-switch" type="button" onClick={handleSignOut}>
                    Sign out
                  </button>
                </div>
              </>
            )}

            {message && (
              <p className="auth-error" role="status">
                {message}
              </p>
            )}
          </article>
        </div>
      </section>
    </main>
  )
}
