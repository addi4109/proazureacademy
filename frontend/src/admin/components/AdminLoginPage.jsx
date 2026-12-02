import { useRef, useState } from 'react'
import loginImage from '../assets/login.jpg'
import Turnstile from '../../components/Turnstile.jsx'
import * as websiteAdminApi from '../lib/executiveTeam.js'
import * as portalAdminApi from '../../portal-admin/lib/executiveTeam.js'

// Both admin areas share this form, but each signs in against its own session
// storage and opens its own panel instead of falling through to the other one.
export default function AdminLoginPage({ portal = false }) {
  const adminApi = portal ? portalAdminApi : websiteAdminApi
  const panelPath = portal ? '/admin/portal' : '/admin/website'
  const captchaRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [challengeToken, setChallengeToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)

  async function handleSubmit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFeedback(null)

    if (!turnstileToken) {
      setFeedback({ type: 'error', text: 'Please complete the security check before logging in.' })
      captchaRef.current?.reset()
      return
    }

    setSubmitting(true)
    try {
      const result = await adminApi.loginAdmin(
        String(data.get('email') || '').trim(),
        String(data.get('password') || ''),
        turnstileToken,
      )

      if (result.mfaRequired) {
        setChallengeToken(result.challengeToken)
        return
      }

      if (!result.token) throw new Error('Login could not be completed. Please try again.')
      adminApi.setAdminToken(result.token)
      window.location.href = panelPath
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
      captchaRef.current?.reset()
    }
  }

  async function handleMfaSubmit(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setFeedback(null)
    setSubmitting(true)

    try {
      const result = await adminApi.verifyAdminMfa(
        challengeToken,
        String(data.get('code') || '').trim(),
      )
      if (!result.token) throw new Error('Verification could not be completed. Please try again.')
      adminApi.setAdminToken(result.token)
      window.location.href = panelPath
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      setSubmitting(false)
    }
  }

  function restartLogin() {
    setChallengeToken('')
    setFeedback(null)
  }

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <button
            type="button"
            className="auth-visual__back"
            aria-label="Go back"
            onClick={() => {
              if (window.history.length > 1) window.history.back()
              else window.location.assign('/')
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Administrator access.</h2>
            <p>
              Sign in with your admin credentials to manage academy content and
              registrations.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card auth-card--register">
            <div className="auth-card__header">
              <h1>
                {challengeToken
                  ? 'Verify Sign-In'
                  : portal
                    ? 'Portal Admin Login'
                    : 'Website Admin Login'}
              </h1>
              <p>
                {challengeToken
                  ? 'Enter the code from your authenticator app or a recovery code.'
                  : 'Restricted area. Authorized administrators only.'}
              </p>
            </div>
            {challengeToken ? (
              <form className="auth-form" onSubmit={handleMfaSubmit}>
                <div className="contact-field">
                  <label htmlFor="admin-mfa-code">Verification code</label>
                  <input
                    id="admin-mfa-code"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="Enter 6-digit code or recovery code"
                    required
                    autoFocus
                  />
                </div>
                {feedback && (
                  <p className="contact-form__error" role="status">
                    {feedback.text}
                  </p>
                )}
                <button
                  className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                  type="submit"
                  disabled={submitting}
                >
                  {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                  {submitting ? 'Verifying...' : 'Verify and Login'}
                </button>
                <button type="button" className="auth-link-button" onClick={restartLogin}>
                  Start over
                </button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit}>
                <div className="contact-field">
                  <label htmlFor="admin-email">Admin Email</label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    placeholder="Enter your admin email"
                    required
                  />
                </div>
                <div className="contact-field">
                  <label htmlFor="admin-password">Password</label>
                  <input
                    id="admin-password"
                    name="password"
                    type="password"
                    placeholder="Enter your password"
                    required
                  />
                </div>
                <div className="contact-field">
                  <label>Security check</label>
                  <Turnstile ref={captchaRef} onTokenChange={setTurnstileToken} action="admin_login" />
                </div>
                {feedback && (
                  <p
                    className={
                      feedback.type === 'error'
                        ? 'contact-form__error'
                        : 'contact-form__success'
                    }
                    role="status"
                  >
                    {feedback.text}
                  </p>
                )}
                <button
                  className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                  type="submit"
                  disabled={submitting}
                >
                  {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                  {submitting ? 'Verifying...' : 'Login'}
                </button>
              </form>
            )}
            <p className="auth-card__footer">
              Looking for the student portal? <a href="/login">Login</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
