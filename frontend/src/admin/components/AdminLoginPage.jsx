import { useRef, useState } from 'react'
import QRCode from 'qrcode'
import loginImage from '../assets/admin-login.jpg'
import BackButton from '../../components/BackButton.jsx'
import Turnstile from '../../components/Turnstile.jsx'
import * as websiteAdminApi from '../lib/executiveTeam.js'
import * as portalAdminApi from '../../portal-admin/lib/executiveTeam.js'

// Both admin areas share this form, but each signs in against its own session
// storage and opens its own panel instead of falling through to the other one.
export default function AdminLoginPage({ portal = false }) {
  const adminApi = portal ? portalAdminApi : websiteAdminApi
  const panelPath = portal ? '/admin/portal' : '/admin/website'
  const captchaRef = useRef(null)
  const submittingRef = useRef(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [challengeToken, setChallengeToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState(null)
  const [enrollmentRequired, setEnrollmentRequired] = useState(false)
  const [enrollmentToken, setEnrollmentToken] = useState('')
  const [enrollmentPassword, setEnrollmentPassword] = useState('')
  const [enrollmentSecret, setEnrollmentSecret] = useState('')
  const [enrollmentUri, setEnrollmentUri] = useState('')
  const [enrollmentQrCode, setEnrollmentQrCode] = useState('')
  const [enrollmentCode, setEnrollmentCode] = useState('')
  const [enrollmentSubmitting, setEnrollmentSubmitting] = useState(false)
  const [enrollmentError, setEnrollmentError] = useState(null)
  const [recoveryCodes, setRecoveryCodes] = useState([])

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current || submitting) return
    const data = new FormData(event.currentTarget)
    setFeedback(null)

    const captchaToken = turnstileToken
    if (!captchaToken) {
      setFeedback({ type: 'error', text: 'Please complete the security check before logging in.' })
      captchaRef.current?.reset()
      setTurnstileToken('')
      return
    }

    submittingRef.current = true
    setTurnstileToken('')
    setSubmitting(true)
    try {
      let freshCaptchaToken = captchaToken
    try {
      freshCaptchaToken = await captchaRef.current.getToken()
    } catch (refreshError) {
      setFeedback({ type: 'error', text: refreshError?.message || 'Please complete the security check again.' })
      captchaRef.current?.reset()
      setTurnstileToken('')
      setSubmitting(false)
      submittingRef.current = false
      return
    }
    setTurnstileToken('')

    const result = await adminApi.loginAdmin(
        String(data.get('email') || '').trim(),
        String(data.get('password') || ''),
        freshCaptchaToken,
      )

      if (result.mfaRequired) {
        setChallengeToken(result.challengeToken)
        return
      }

      if (result.mfaEnrollmentRequired) {
        const password = String(data.get('password') || '')
        setEnrollmentPassword(password)
        setEnrollmentToken(result.token || '')
        setEnrollmentError(null)
        setEnrollmentSubmitting(true)
        try {
          const enrollment = await adminApi.enrollAdminMfa(password, result.token || '')
          setEnrollmentSecret(enrollment.secret || '')
          setEnrollmentUri(enrollment.otpauthUri || '')
          if (enrollment.otpauthUri) {
            try {
              setEnrollmentQrCode(await QRCode.toDataURL(enrollment.otpauthUri, { width: 180, margin: 1 }))
            } catch {
              setEnrollmentQrCode('')
            }
          }
          setEnrollmentRequired(true)
        } catch (error) {
          setEnrollmentError(error.message)
          setEnrollmentRequired(true)
        } finally {
          setEnrollmentSubmitting(false)
        }
        return
      }

      adminApi.setAdminToken(result.token)
      window.location.href = panelPath
    } catch (error) {
      setFeedback({ type: 'error', text: error.message })
    } finally {
      submittingRef.current = false
      setSubmitting(false)
      captchaRef.current?.reset()
      setTurnstileToken('')
    }
  }

  async function handleMfaSubmit(event) {
    event.preventDefault()
    if (submitting) return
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
    setEnrollmentRequired(false)
    setEnrollmentToken('')
    setEnrollmentPassword('')
    setEnrollmentSecret('')
    setEnrollmentUri('')
    setEnrollmentQrCode('')
    setEnrollmentCode('')
    setEnrollmentError(null)
    setRecoveryCodes([])
  }

  async function handleEnrollmentSubmit(event) {
    event.preventDefault()
    setEnrollmentError(null)
    setEnrollmentSubmitting(true)
    try {
      const result = await adminApi.confirmAdminMfa(enrollmentCode.trim(), enrollmentToken)
      if (result.token) adminApi.setAdminToken(result.token)
      setRecoveryCodes(Array.isArray(result.recoveryCodes) ? result.recoveryCodes : [])
      setEnrollmentRequired(false)
      setEnrollmentSecret('')
      setEnrollmentUri('')
      window.location.href = panelPath
    } catch (error) {
      setEnrollmentError(error.message)
    } finally {
      setEnrollmentSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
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
                {enrollmentRequired
                  ? 'Set Up Multi-Factor Authentication'
                  : challengeToken
                    ? 'Verify Sign-In'
                    : portal
                      ? 'Portal Admin Login'
                      : 'Website Admin Login'}
              </h1>
              <p>
                {enrollmentRequired
                  ? 'Multi-factor authentication is required before this administrator account can be used.'
                  : challengeToken
                    ? 'Enter the code from your authenticator app or a recovery code.'
                    : 'Restricted area. Authorized administrators only.'}
              </p>
            </div>
            {enrollmentRequired ? (
              <form className="auth-form" onSubmit={handleEnrollmentSubmit}>
                <div className="contact-field">
                  <label>Multi-factor authentication setup</label>
                  <p style={{ margin: '0 0 12px', fontSize: '14px', lineHeight: 1.6, color: '#3d4a63' }}>
                    Add this account to your authenticator app, then enter the 6-digit code to finish setup.
                  </p>
                  {enrollmentQrCode && (
                    <div style={{ margin: '0 0 16px', textAlign: 'center' }}>
                      <img src={enrollmentQrCode} alt="MFA setup QR code" style={{ width: '180px', height: '180px' }} />
                    </div>
                  )}
                  {enrollmentSecret && (
                    <p style={{ margin: '0 0 8px', fontSize: '14px', lineHeight: 1.6, color: '#3d4a63', wordBreak: 'break-all' }}>
                      Secret: <strong>{enrollmentSecret}</strong>
                    </p>
                  )}
                  {enrollmentUri && (
                    <p style={{ margin: '0 0 12px', fontSize: '12px', lineHeight: 1.6, color: '#7b879c', wordBreak: 'break-all' }}>
                      {enrollmentUri}
                    </p>
                  )}
                </div>
                <div className="contact-field">
                  <label htmlFor="admin-enrollment-code">Verification code</label>
                  <input
                    id="admin-enrollment-code"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    placeholder="Enter 6-digit code"
                    value={enrollmentCode}
                    onChange={(event) => setEnrollmentCode(event.target.value)}
                    required
                    autoFocus
                  />
                </div>
                {enrollmentError && (
                  <p className="contact-form__error" role="status">
                    {enrollmentError}
                  </p>
                )}
                {enrollmentSubmitting && (
                  <p className="contact-form__success" role="status">
                    Preparing enrollment...
                  </p>
                )}
                <button
                  className={`contact-submit auth-submit ${enrollmentSubmitting ? 'auth-submit--loading' : ''}`}
                  type="submit"
                  disabled={enrollmentSubmitting || !enrollmentCode.trim()}
                >
                  {enrollmentSubmitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                  {enrollmentSubmitting ? 'Verifying...' : 'Enable multi-factor authentication'}
                </button>
                <button type="button" className="auth-link-button" onClick={restartLogin}>
                  Start over
                </button>
              </form>
            ) : challengeToken ? (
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
