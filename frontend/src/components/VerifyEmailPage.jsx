import { useEffect, useState } from 'react'
import {
  applyActionCode,
  onAuthStateChanged,
  sendEmailVerification,
} from 'firebase/auth'
import BackButton from './BackButton.jsx'
import loginImage from '../assets/login.jpg'
import { firebaseAuth } from '../lib/firebase.js'
import { getDashboardPathForRole, getUserRole } from '../lib/dashboardRoutes.js'

const COOLDOWN_SECONDS = 60

function getParams() {
  try {
    const params = new URLSearchParams(window.location.search)
    return {
      mode: params.get('mode') || '',
      oobCode: params.get('oobCode') || '',
    }
  } catch {
    return { mode: '', oobCode: '' }
  }
}

const actionCodeSettings = {
  url: `${window.location.origin}/verify-email`,
  handleCodeInApp: false,
}

function Spinner() {
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-block',
        width: '1.4rem',
        height: '1.4rem',
        border: '3px solid rgba(37, 99, 235, 0.2)',
        borderTopColor: '#2563eb',
        borderRadius: '50%',
        animation: 'spin 0.8s linear infinite',
      }}
    />
  )
}

export default function VerifyEmailPage() {
  const [params] = useState(getParams)
  const [status, setStatus] = useState('loading') // loading | success | expired | invalid | error
  const [message, setMessage] = useState('')
  const [user, setUser] = useState(() => firebaseAuth.currentUser)
  const [resending, setResending] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      setUser(currentUser)
    })
    return unsubscribe
  }, [])

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = window.setTimeout(() => setCooldown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  useEffect(() => {
    const { mode, oobCode } = params

    if (!oobCode || mode !== 'verifyEmail') {
      setStatus('invalid')
      setMessage(
        'This verification link is missing required information. Please request a new verification email.',
      )
      return undefined
    }

    let active = true
    setStatus('loading')

    applyActionCode(firebaseAuth, oobCode)
      .then(() => {
        if (!active) return
        const currentUser = firebaseAuth.currentUser
        if (currentUser) {
          currentUser.reload().catch(() => undefined)
        }
        setStatus('success')
        setMessage('Your email address has been verified successfully.')
      })
      .catch((error) => {
        if (!active) return
        const code = error?.code
        if (code === 'auth/expired-action-code') {
          setStatus('expired')
          setMessage('This verification link has expired. Please request a new one.')
        } else if (
          code === 'auth/invalid-action-code' ||
          code === 'auth/user-disabled'
        ) {
          setStatus('invalid')
          setMessage(
            'This verification link is invalid or has already been used. Please request a new verification email.',
          )
        } else {
          setStatus('error')
          setMessage(error?.message || 'Could not verify your email right now. Please try again.')
        }
      })

    return () => {
      active = false
    }
  }, [params])

  async function handleResend() {
    const currentUser = firebaseAuth.currentUser
    if (!currentUser) {
      setMessage('Please sign in to resend the verification email.')
      return
    }

    setResending(true)
    setMessage('')
    try {
      await sendEmailVerification(currentUser, actionCodeSettings)
      setMessage(`A new verification link has been sent to ${currentUser.email}.`)
      setCooldown(COOLDOWN_SECONDS)
    } catch (error) {
      if (error?.code === 'auth/too-many-requests') {
        setMessage('Too many requests. Please wait a few minutes and try again.')
      } else {
        setMessage(error?.message || 'Could not resend the verification link.')
      }
    } finally {
      setResending(false)
    }
  }

  const continueHref =
    user && user.emailVerified
      ? getDashboardPathForRole(getUserRole(user))
      : '/login'

  return (
    <main className="auth-page">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Verify your email.</h2>
            <p>
              Confirm your email address to activate your ProAzure Academy account and
              continue your learning journey.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">
            <div className="auth-card__header">
              <h1>Email Verification</h1>
              <p>Securely confirm your ProAzure Academy account.</p>
            </div>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '1rem',
                textAlign: 'center',
                padding: '0.5rem 0 1rem',
              }}
            >
              {status === 'loading' && (
                <>
                  <Spinner />
                  <p style={{ margin: 0, color: '#475569' }}>Verifying your email address...</p>
                </>
              )}

              {status === 'success' && (
                <>
                  <div
                    aria-hidden="true"
                    style={{
                      width: '3.5rem',
                      height: '3.5rem',
                      borderRadius: '50%',
                      background: '#dcfce7',
                      color: '#16a34a',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '1.75rem',
                      fontWeight: 700,
                    }}
                  >
                    ✓
                  </div>
                  <h2 style={{ margin: 0, color: '#0f172a', fontSize: '1.25rem' }}>
                    Email verified
                  </h2>
                  <p style={{ margin: 0, color: '#475569', lineHeight: 1.6 }}>
                    {message} You can now continue to your account.
                  </p>
                  <a className="contact-submit auth-submit" href={continueHref} style={{ marginTop: '0.5rem' }}>
                    Continue
                  </a>
                </>
              )}

              {(status === 'expired' || status === 'invalid' || status === 'error') && (
                <>
                  <div
                    aria-hidden="true"
                    style={{
                      width: '3.5rem',
                      height: '3.5rem',
                      borderRadius: '50%',
                      background: status === 'expired' ? '#fef3c7' : '#fee2e2',
                      color: status === 'expired' ? '#d97706' : '#dc2626',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: '1.75rem',
                      fontWeight: 700,
                    }}
                  >
                    {status === 'expired' ? '!' : '×'}
                  </div>
                  <h2 style={{ margin: 0, color: '#0f172a', fontSize: '1.25rem' }}>
                    {status === 'expired'
                      ? 'Link expired'
                      : status === 'invalid'
                      ? 'Invalid link'
                      : 'Verification failed'}
                  </h2>
                  <p style={{ margin: 0, color: '#475569', lineHeight: 1.6 }}>
                    {message}
                  </p>

                  {user ? (
                    <button
                      className="contact-submit auth-submit"
                      type="button"
                      onClick={handleResend}
                      disabled={resending || cooldown > 0}
                      style={{ marginTop: '0.5rem' }}
                    >
                      {resending
                        ? 'Sending...'
                        : cooldown > 0
                        ? `Resend in ${cooldown}s`
                        : 'Resend verification email'}
                    </button>
                  ) : (
                    <p style={{ margin: 0, color: '#64748b', fontSize: '0.9rem' }}>
                      Sign in to resend a verification email.
                    </p>
                  )}

                  <p className="auth-card__footer" style={{ marginTop: '0.5rem' }}>
                    <a href="/login">Back to Login</a>
                    {' · '}
                    <a href="/register">Register</a>
                  </p>
                </>
              )}
            </div>

          </div>
        </div>
      </section>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </main>
  )
}