import { useEffect, useRef, useState } from 'react'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import AuthShell from './AuthShell.jsx'
import Turnstile from './Turnstile.jsx'
import { firebaseAuth } from '../lib/firebase.js'
import { verifyLoginCaptcha } from '../lib/executiveTeam.js'
import { saveUserRole } from '../lib/dashboardRoutes.js'
import {
  APPROVAL_STATES,
  INSTITUTE_PORTAL_ROLE,
  checkInstituteAccess,
} from '../lib/institutionAccess.js'

function getLoginErrorMessage(error) {
  if (
    error?.code === 'auth/invalid-email' ||
    error?.code === 'auth/invalid-credential' ||
    error?.code === 'auth/user-not-found' ||
    error?.code === 'auth/wrong-password'
  ) {
    return 'Invalid email or password.'
  }
  if (error?.code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please try again later.'
  }
  if (error?.code === 'auth/network-request-failed') {
    return 'Network error. Please check your connection and try again.'
  }
  return error?.message || 'Could not log in. Please try again.'
}

export default function InstitutionLoginPage() {
  const captchaRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [accountDeactivated, setAccountDeactivated] = useState(false)

  useEffect(() => {
    const currentUser = firebaseAuth.currentUser
    if (!currentUser || !currentUser.emailVerified) return undefined

    let active = true
    checkInstituteAccess().then(({ state }) => {
      if (!active) return
      if (state === APPROVAL_STATES.approved) {
        window.location.replace('/')
      } else if (state === APPROVAL_STATES.pending) {
        window.location.replace('/pending-approval')
      }
    })

    return () => {
      active = false
    }
  }, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setAccountDeactivated(false)

    const data = new FormData(event.currentTarget)
    const email = String(data.get('identity') || '').trim()
    const password = String(data.get('password') || '')

    if (!turnstileToken) {
      setFormError('Please complete the security check before logging in.')
      captchaRef.current?.reset()
      return
    }

    setSubmitting(true)
    try {
      await verifyLoginCaptcha(turnstileToken)
      const { user } = await signInWithEmailAndPassword(firebaseAuth, email, password)

      if (!user.emailVerified) {
        await signOut(firebaseAuth)
        setFormError('Please verify your email address before logging in.')
        return
      }

      const { state, error } = await checkInstituteAccess()

      if (state === APPROVAL_STATES.error) {
        await signOut(firebaseAuth)
        setFormError(
          error?.message || 'Could not verify your institute approval status. Please try again.',
        )
        return
      }

      if (state === APPROVAL_STATES.notInstitute) {
        await signOut(firebaseAuth)
        setFormError(
          'This account is not registered as an institution. Use the main ProAzure Academy login for other roles.',
        )
        return
      }

      if (state === APPROVAL_STATES.deactivated) {
        await signOut(firebaseAuth)
        setAccountDeactivated(true)
        return
      }

      if (state === APPROVAL_STATES.rejected) {
        await signOut(firebaseAuth)
        setFormError(
          'Your institute registration was not approved. Please contact proazureacademy@gmail.com for help.',
        )
        return
      }

      saveUserRole(user.email || email, INSTITUTE_PORTAL_ROLE, user.uid)

      if (state === APPROVAL_STATES.approved) {
        window.location.replace('/')
        return
      }

      window.location.replace('/pending-approval')
    } catch (error) {
      setFormError(getLoginErrorMessage(error))
    } finally {
      setSubmitting(false)
      captchaRef.current?.reset()
    }
  }

  return (
    <AuthShell>
      {accountDeactivated ? (
        <div className="auth-deactivated" role="alert">
          <span className="auth-deactivated__icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="10" width="16" height="10" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 7.5-1.9" />
              <path d="M12 14v2" />
            </svg>
          </span>
          <div className="auth-card__header">
            <h1>Account Deactivated</h1>
            <p>
              Your institute account has been deactivated by the administrator. Please contact
              ProAzure Academy support for reactivation.
            </p>
          </div>
          <a
            className="contact-submit auth-submit auth-deactivated__contact"
            href="mailto:proazureacademy@gmail.com"
          >
            Contact Support
          </a>
        </div>
      ) : (
        <>
          <div className="auth-card__header">
            <h1>Institute Login</h1>
            <p>Sign in with the email address registered for your institute.</p>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="contact-field">
              <label htmlFor="institute-login-email">Email Address</label>
              <input
                id="institute-login-email"
                name="identity"
                type="email"
                autoComplete="email"
                placeholder="Enter your email address"
                required
              />
            </div>
            <div className="contact-field">
              <label htmlFor="institute-login-password">Password</label>
              <input
                id="institute-login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                required
              />
            </div>
            <div className="contact-field">
              <label>Security check</label>
              <Turnstile ref={captchaRef} onTokenChange={setTurnstileToken} action="user_login" />
            </div>
            {formError && (
              <p className="contact-form__error" role="alert">
                {formError}
              </p>
            )}
            <button
              className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
              type="submit"
              disabled={submitting}
            >
              {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
              {submitting ? 'Signing in...' : 'Login'}
            </button>
          </form>
          <p className="auth-card__footer">
            New institute? <a href="/register">Register your institute</a>
          </p>
        </>
      )}
    </AuthShell>
  )
}
