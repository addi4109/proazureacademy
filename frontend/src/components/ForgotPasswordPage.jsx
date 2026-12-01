import { useState } from 'react'
import loginImage from '../assets/login.jpg'
import { requestPasswordReset } from '../lib/passwordReset.js'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setMessage('')

    const address = email.trim()
    if (!address) {
      setError('Please enter your email address.')
      return
    }

    setSubmitting(true)
    try {
      const data = await requestPasswordReset(address)
      setMessage(
        data?.message ||
          'If an account exists for that email address, a password reset link has been sent.',
      )
      setEmail('')
    } catch (requestError) {
      if (requestError?.status === 429) {
        setError('Too many reset requests. Please wait a few minutes and try again.')
      } else {
        setError('Could not send the reset email right now. Please try again.')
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
            <h2>Get back to your learning journey.</h2>
            <p>
              Enter the email address linked to your account and we will send you a secure
              link to choose a new password.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">
            <div className="auth-card__header">
              <h1>Forgot Password</h1>
              <p>We will email you a secure link to reset your password.</p>
            </div>
            <form className="auth-form" onSubmit={handleSubmit}>
              <div className="contact-field">
                <label htmlFor="forgot-email">Email Address</label>
                <input
                  id="forgot-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
              {error && (
                <p className="contact-form__error" role="alert">
                  {error}
                </p>
              )}
              {message && (
                <p className="contact-form__success" role="status">
                  {message}
                </p>
              )}
              <button
                className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                type="submit"
                disabled={submitting}
              >
                {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                {submitting ? 'Sending link...' : 'Send Reset Link'}
              </button>
            </form>
            <p className="auth-card__footer">
              Remembered your password? <a href="/login">Back to Login</a>
            </p>
          </div>
        </div>
      </section>
    </main>
  )
}
