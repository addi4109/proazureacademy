import { useState } from 'react'
import loginImage from '../assets/login.jpg'
import { resetPassword } from '../lib/passwordReset.js'

const MIN_PASSWORD_LENGTH = 8

function getTokenFromUrl() {
  try {
    return new URLSearchParams(window.location.search).get('token') || ''
  } catch {
    return ''
  }
}

export default function ResetPasswordPage() {
  const [token] = useState(getTokenFromUrl)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const hasToken = Boolean(token)

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
      return
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      await resetPassword({ token, password })
      setSuccess(true)
      setPassword('')
      setConfirmPassword('')
    } catch (requestError) {
      if (requestError?.status === 429) {
        setError('Too many reset attempts. Please wait a few minutes and try again.')
      } else if (requestError?.status === 400) {
        setError(requestError.message || 'This reset link is invalid or has expired.')
      } else {
        setError('Could not reset your password right now. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Secure your account.</h2>
            <p>
              Choose a strong password you have not used before. Your other signed-in
              devices will be signed out after the reset.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">
            {success ? (
              <>
                <div className="auth-card__header">
                  <h1>Password Updated</h1>
                  <p>Your password has been reset successfully.</p>
                </div>
                <div className="auth-form">
                  <p className="contact-form__success" role="status">
                    You can now log in with your new password.
                  </p>
                  <a className="contact-submit auth-submit" href="/login">
                    Continue to Login
                  </a>
                </div>
              </>
            ) : (
              <>
                <div className="auth-card__header">
                  <h1>Reset Password</h1>
                  <p>Enter and confirm your new password below.</p>
                </div>

                {!hasToken ? (
                  <>
                    <div className="auth-form">
                      <p className="contact-form__error" role="alert">
                        This reset link is invalid or incomplete. Please request a new one.
                      </p>
                      <a className="contact-submit auth-submit" href="/forgot-password">
                        Request a New Link
                      </a>
                    </div>
                  </>
                ) : (
                  <form className="auth-form" onSubmit={handleSubmit}>
                    <div className="contact-field">
                      <label htmlFor="reset-password">New Password</label>
                      <div className="auth-password-field">
                        <input
                          id="reset-password"
                          name="password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Create a new password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          minLength={MIN_PASSWORD_LENGTH}
                          required
                        />
                        <button
                          type="button"
                          className="auth-password-toggle"
                          onClick={() => setShowPassword((visible) => !visible)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showPassword}
                        >
                          {showPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>
                    <div className="contact-field">
                      <label htmlFor="reset-confirm-password">Confirm Password</label>
                      <div className="auth-password-field">
                        <input
                          id="reset-confirm-password"
                          name="confirmPassword"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          placeholder="Re-enter your new password"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          minLength={MIN_PASSWORD_LENGTH}
                          required
                        />
                        <button
                          type="button"
                          className="auth-password-toggle"
                          onClick={() => setShowConfirmPassword((visible) => !visible)}
                          aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                          aria-pressed={showConfirmPassword}
                        >
                          {showConfirmPassword ? 'Hide' : 'Show'}
                        </button>
                      </div>
                      <span className="auth-field-hint">
                        Use at least {MIN_PASSWORD_LENGTH} characters.
                      </span>
                    </div>
                    {error && (
                      <p className="contact-form__error" role="alert">
                        {error}
                      </p>
                    )}
                    <button
                      className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                      type="submit"
                      disabled={submitting}
                    >
                      {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                      {submitting ? 'Resetting...' : 'Reset Password'}
                    </button>
                  </form>
                )}

                <p className="auth-card__footer">
                  <a href="/forgot-password">Request a new reset link</a>
                  {' · '}
                  <a href="/login">Back to Login</a>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
