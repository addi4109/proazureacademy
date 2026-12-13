import { useEffect, useRef, useState } from 'react'
import loginImage from '../assets/login.jpg'
import {
  requestOtp,
  verifyOtp,
  resetPassword,
} from '../lib/passwordReset.js'
import { showToast } from '../lib/toast.js'

const MIN_PASSWORD_LENGTH = 8

export default function ForgotPasswordPage() {
  const [step, setStep] = useState('email') // 'email' | 'otp' | 'password'
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const submittingRef = useRef(false)
  const [submitting, setSubmitting] = useState(false)
  const [countdown, setCountdown] = useState(0)

  useEffect(() => {
    if (countdown <= 0) return undefined
    const timer = window.setInterval(() => {
      setCountdown((value) => (value > 0 ? value - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [countdown])

  async function handleSendOtp(event) {
    event.preventDefault()
    if (submittingRef.current || submitting) return
    const address = email.trim()
    if (!address) {
      showToast('Please enter your email address.', 'error')
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    try {
      await requestOtp(address)
      showToast('If an account exists, a verification code has been sent.', 'success')
      setCountdown(60)
      setStep('otp')
    } catch (requestError) {
      console.error('send-otp failed', requestError)
      if (requestError?.status === 429) {
        showToast('Too many requests. Please wait a few minutes and try again.', 'error')
      } else {
        showToast(requestError?.message || 'Could not send the code right now. Please try again.', 'error')
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault()
    if (submittingRef.current || submitting) return
    if (!/^\d{6}$/.test(otp)) {
      showToast('Please enter the 6-digit code.', 'error')
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    try {
      const data = await verifyOtp({ email: email.trim(), otp })
      setResetToken(data?.resetToken || '')
      showToast('Code verified. You can now set a new password.', 'success')
      setStep('password')
    } catch (requestError) {
      console.error('verify-otp failed', requestError)
      if (requestError?.status === 429) {
        showToast('Too many attempts. Please wait and try again.', 'error')
      } else if (requestError?.status === 400) {
        showToast(requestError?.message || 'Invalid or expired code.', 'error')
      } else {
        showToast(requestError?.message || 'Could not verify the code right now. Please try again.', 'error')
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function handleResendOtp() {
    if (countdown > 0 || submittingRef.current || submitting) return
    submittingRef.current = true
    setSubmitting(true)
    try {
      await requestOtp(email.trim())
      showToast('A new verification code has been sent.', 'success')
      setCountdown(60)
      setOtp('')
    } catch (requestError) {
      console.error('resend-otp failed', requestError)
      if (requestError?.status === 429) {
        showToast('Too many requests. Please wait a few minutes and try again.', 'error')
      } else {
        showToast(requestError?.message || 'Could not resend the code right now. Please try again.', 'error')
      }
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault()
    if (submittingRef.current || submitting) return
    if (password.length < MIN_PASSWORD_LENGTH) {
      showToast(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, 'error')
      return
    }
    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error')
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    try {
      await resetPassword({ token: resetToken, password })
      showToast('Your password has been reset. You can now log in.', 'success')
      setStep('done')
    } catch (requestError) {
      console.error('reset-password failed', requestError)
      if (requestError?.status === 429) {
        showToast('Too many attempts. Please wait and try again.', 'error')
      } else if (requestError?.status === 400) {
        showToast(requestError?.message || 'This reset link is invalid or has expired.', 'error')
      } else {
        showToast(requestError?.message || 'Could not reset your password right now. Please try again.', 'error')
      }
    } finally {
      submittingRef.current = false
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
              Verify your email with a one-time code, then choose a new password.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">
            {step === 'email' && (
              <>
                <div className="auth-card__header">
                  <h1>Forgot Password</h1>
                  <p>Enter the email address linked to your account.</p>
                </div>
                <form className="auth-form" onSubmit={handleSendOtp}>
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
                  <button
                    className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                    {submitting ? 'Sending code...' : 'Send OTP'}
                  </button>
                </form>
                <p className="auth-card__footer">
                  Remembered your password? <a href="/login">Back to Login</a>
                </p>
              </>
            )}

            {step === 'otp' && (
              <>
                <div className="auth-card__header">
                  <h1>Verify Code</h1>
                  <p>Enter the 6-digit code sent to {email}.</p>
                </div>
                <form className="auth-form" onSubmit={handleVerifyOtp}>
                  <div className="contact-field">
                    <label htmlFor="otp-code">Verification Code</label>
                    <input
                      id="otp-code"
                      name="otp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter 6-digit code"
                      maxLength={6}
                      value={otp}
                      onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                      required
                    />
                  </div>
                  <button
                    className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                    {submitting ? 'Verifying...' : 'Verify OTP'}
                  </button>
                </form>
                <div className="auth-card__footer">
                  {countdown > 0 ? (
                    <span>Resend code in {countdown}s</span>
                  ) : (
                    <button type="button" onClick={handleResendOtp} disabled={submitting}>
                      Resend OTP
                    </button>
                  )}
                  {' · '}
                  <a href="/login">Back to Login</a>
                </div>
              </>
            )}

            {step === 'password' && (
              <>
                <div className="auth-card__header">
                  <h1>Reset Password</h1>
                  <p>Enter and confirm your new password below.</p>
                </div>
                <form className="auth-form" onSubmit={handleResetPassword}>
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
                  <button
                    className={`contact-submit auth-submit ${submitting ? 'auth-submit--loading' : ''}`}
                    type="submit"
                    disabled={submitting}
                  >
                    {submitting && <span className="auth-submit__spinner" aria-hidden="true" />}
                    {submitting ? 'Resetting...' : 'Reset Password'}
                  </button>
                </form>
                <p className="auth-card__footer">
                  <a href="/login">Back to Login</a>
                </p>
              </>
            )}

            {step === 'done' && (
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
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
