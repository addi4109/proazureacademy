import { useEffect, useRef, useState } from 'react'
import { signInWithEmailAndPassword, signInWithCustomToken, signOut } from 'firebase/auth'
import { authImages, useRotatingImage } from '../lib/authImages.js'
import Turnstile from './Turnstile.jsx'
import BackButton from './BackButton.jsx'
import { firebaseAuth } from '../lib/firebase.js'
import {
  createPortalHandoff,
  fetchRegistrationStatus,
  loadProfileFromDb,
  sendLoginOtp,
  verifyLoginOtpCode,
} from '../lib/executiveTeam.js'
import { getAccountId } from '../lib/userData.js'
import {
  getDashboardPathForRole,
  getUserRole,
  isApprovalRole,
  saveUserRole,
} from '../lib/dashboardRoutes.js'
import { getPortalIdForRole, getPortalUrlForRole } from '../lib/portalRoutes.js'

function createHandoffState() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}

function getLoginErrorMessage(error) {
  if (error?.code === 'auth/invalid-email' || error?.code === 'auth/invalid-credential') {
    return 'Invalid email or password.'
  }
  if (error?.code === 'auth/user-not-found' || error?.code === 'auth/wrong-password') {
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

export default function LoginPage() {
  const rotatingImage = useRotatingImage(authImages)
  const captchaRef = useRef(null)
  const submittingRef = useRef(false)
  const verifyingOtpRef = useRef(false)
  const resendingOtpRef = useRef(false)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [accountDeactivated, setAccountDeactivated] = useState(false)

  const [otpStep, setOtpStep] = useState(false)
  const [otpEmail, setOtpEmail] = useState('')
  const [idToken, setIdToken] = useState('')
  const [otpValue, setOtpValue] = useState('')
  const [otpError, setOtpError] = useState('')
  const [verifyingOtp, setVerifyingOtp] = useState(false)
  const [sendingOtp, setSendingOtp] = useState(false)
  const [resendingOtp, setResendingOtp] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [otpChallengeToken, setOtpChallengeToken] = useState('')
  const [otpTurnstileToken, setOtpTurnstileToken] = useState('')
  const otpCaptchaRef = useRef(null)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = setTimeout(() => setResendCooldown((c) => c - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendCooldown])

  async function finishLogin(user, email) {
    const identity = { email: user.email || email, uid: user.uid }
    const role = getUserRole(identity)
    const needsApproval = isApprovalRole(role)

    // Issue every independent request at once. The portal handoff token is
    // minted alongside the profile lookup so the redirect costs no extra round
    // trip after verification.
    const handoffState = createHandoffState()
    let handoffPortalUrl = getPortalUrlForRole(role)
    let handoffPortalId = getPortalIdForRole(role)
    const startHandoff = (portalUrl, portalId) =>
      portalUrl
        ? createPortalHandoff({ state: handoffState, portal: portalId }).catch(() => null)
        : Promise.resolve(null)

    let handoffPromise = startHandoff(handoffPortalUrl, handoffPortalId)

    const [profileResult, approvalResult] = await Promise.allSettled([
      loadProfileFromDb(getAccountId(identity)),
      needsApproval ? fetchRegistrationStatus({ role }) : Promise.resolve(null),
    ])

    const profile = profileResult.status === 'fulfilled' ? profileResult.value : null
    if (profile?.active === false) {
      await signOut(firebaseAuth)
      setAccountDeactivated(true)
      return
    }

    let effectiveRole = role

    if (needsApproval) {
      try {
        if (approvalResult.status === 'rejected') throw approvalResult.reason
        let approval = approvalResult.value

        if (!approval?.approval) {
          const fallback = await fetchRegistrationStatus({})
          if (fallback?.approval) approval = fallback
        }

        if (!approval?.approval) {
          await signOut(firebaseAuth)
          setFormError('Approval in process. Your account activation is in progress.')
          return
        }

        if (approval.status === 'deactivated' || approval.approval?.active === false) {
          await signOut(firebaseAuth)
          setAccountDeactivated(true)
          return
        }

        if (approval.status === 'pending') {
          await signOut(firebaseAuth)
          setFormError('Approval in process. Your account activation is in progress.')
          return
        }

        if (approval.status !== 'approved') {
          window.location.replace('/pending-approval')
          return
        }

        effectiveRole = approval.approval.role || role
        saveUserRole(user.email || email, effectiveRole, user.uid)
      } catch {
        await signOut(firebaseAuth).catch(() => undefined)
        setFormError('Could not verify your account approval status. Please try again.')
        return
      }
    }

    // Approval can refine the role, which changes the destination portal.
    if (effectiveRole !== role) {
      handoffPortalUrl = getPortalUrlForRole(effectiveRole)
      handoffPortalId = getPortalIdForRole(effectiveRole)
      handoffPromise = startHandoff(handoffPortalUrl, handoffPortalId)
    }

    if (handoffPortalUrl) {
      let handoff = await handoffPromise
      if (!handoff?.customToken) {
        handoff = await startHandoff(handoffPortalUrl, handoffPortalId)
      }
      if (handoff?.customToken) {
        const target = new URL(handoffPortalUrl)
        target.hash = new URLSearchParams({
          handoff: handoff.customToken,
          role: effectiveRole,
          state: handoffState,
          portal: handoffPortalId,
        }).toString()
        window.location.replace(target.toString())
        return
      }
    }

    window.location.replace(getDashboardPathForRole(effectiveRole))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (submittingRef.current || submitting) return
    setFormError('')

    const data = new FormData(event.currentTarget)
    const email = String(data.get('identity') || '').trim()
    const password = String(data.get('password') || '')

    const captchaToken = turnstileToken
    if (!captchaToken) {
      setFormError('Please complete the security check before logging in.')
      captchaRef.current?.reset()
      setTurnstileToken('')
      return
    }

    // The CAPTCHA token the user already solved is single-use and has not been
    // sent anywhere yet, so spend it on the OTP request instead of making the
    // user wait for a second challenge to resolve.
    submittingRef.current = true
    setTurnstileToken('')
    setSubmitting(true)

    let token = ''
    let resolvedEmail = email
    try {
      const signInResult = await signInWithEmailAndPassword(firebaseAuth, email, password)
      const { user } = signInResult
      resolvedEmail = user.email || email

      if (!user.emailVerified) {
        await signOut(firebaseAuth)
        setFormError('Please verify your email before logging in.')
        return
      }

      token = await user.getIdToken()
    } catch (error) {
      setFormError(getLoginErrorMessage(error))
      return
    } finally {
      submittingRef.current = false
      setSubmitting(false)
      captchaRef.current?.reset()
    }

    // Show the code screen immediately so the user can start typing while the
    // email is still being delivered; the challenge token arrives with it.
    setIdToken(token)
    setOtpEmail(resolvedEmail)
    setOtpValue('')
    setOtpError('')
    setOtpChallengeToken('')
    setResendCooldown(0)
    setOtpStep(true)
    setSendingOtp(true)

    // The password session is no longer needed: the code step issues its own.
    void signOut(firebaseAuth).catch(() => undefined)

    try {
      const sendResult = await sendLoginOtp(token, captchaToken)
      setOtpChallengeToken(sendResult?.challengeToken || '')
      setResendCooldown(60)
    } catch (error) {
      setOtpError(error?.message || 'Could not send the verification code. Please try again.')
    } finally {
      setSendingOtp(false)
    }
  }

  async function handleVerifyOtp(event) {
    event?.preventDefault?.()
    if (verifyingOtpRef.current || verifyingOtp) return
    setOtpError('')
    if (!/^\d{8}$/.test(otpValue)) {
      setOtpError('Please enter the 8-digit code sent to your email.')
      return
    }

    const captchaToken = otpTurnstileToken
    if (!captchaToken) {
      setOtpError('Please complete the security check before verifying.')
      otpCaptchaRef.current?.reset()
      setOtpTurnstileToken('')
      return
    }

    if (!otpChallengeToken) {
      setOtpError('Your code is still on its way. Please wait a moment.')
      return
    }

    verifyingOtpRef.current = true
    setOtpTurnstileToken('')
    setVerifyingOtp(true)
    try {
      const result = await verifyLoginOtpCode(otpEmail, otpValue, otpChallengeToken, captchaToken)
      const customToken = result?.customToken
      if (!customToken) throw new Error('Verification failed.')

      await signInWithCustomToken(firebaseAuth, customToken)
      const user = firebaseAuth.currentUser
      if (!user) throw new Error('Could not complete login.')

      await finishLogin(user, otpEmail)
    } catch (error) {
      setOtpError(error?.message || 'Invalid verification code.')
    } finally {
      verifyingOtpRef.current = false
      setVerifyingOtp(false)
      otpCaptchaRef.current?.reset()
      setOtpTurnstileToken('')
    }
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || resendingOtpRef.current || resendingOtp || sendingOtp || !idToken) return
    const captchaToken = otpTurnstileToken
    if (!captchaToken) {
      setOtpError('Please complete the security check first.')
      otpCaptchaRef.current?.reset()
      setOtpTurnstileToken('')
      return
    }
    resendingOtpRef.current = true
    setOtpTurnstileToken('')
    setResendingOtp(true)
    setOtpError('')
    try {
      const sendResult = await sendLoginOtp(idToken, captchaToken)
      setOtpChallengeToken(sendResult?.challengeToken || otpChallengeToken)
      setResendCooldown(60)
      setOtpValue('')
    } catch (error) {
      setOtpError(error?.message || 'Could not resend the code.')
    } finally {
      resendingOtpRef.current = false
      setResendingOtp(false)
      otpCaptchaRef.current?.reset()
      setOtpTurnstileToken('')
    }
  }

  function handleBackToLogin() {
    setOtpStep(false)
    setOtpValue('')
    setOtpError('')
    setIdToken('')
    setOtpEmail('')
    setOtpChallengeToken('')
    setOtpTurnstileToken('')
  }

  if (otpStep) {
    return (
      <main className="auth-page auth-page--login">
        <BackButton />
        <section className="auth-layout">
          <div className="auth-visual">
            <img src={rotatingImage} alt="" />
            <div className="auth-visual__content">
              <span className="auth-visual__eyebrow">ProAzure Academy</span>
              <h2>Learning that moves with the industry.</h2>
              <p>
                Practical programs for educators, institutions and professionals who want
                skills that make a measurable difference.
              </p>
            </div>
          </div>
          <div className="auth-panel">
            <div className="auth-card">
              <div className="auth-card__header">
                <span className="auth-card__eyebrow">Two-factor verification</span>
                <h1>Enter Verification Code</h1>
                <p>
                  {sendingOtp ? (
                    <>
                      Sending your 8-digit code to <strong>{otpEmail}</strong>…
                    </>
                  ) : (
                    <>
                      An 8-digit code was sent to <strong>{otpEmail}</strong>. Enter it below to
                      complete your login.
                    </>
                  )}
                </p>
              </div>
              <form className="auth-form" onSubmit={handleVerifyOtp}>
                <div className="contact-field">
                  <label htmlFor="login-otp">Verification code</label>
                  <input
                    id="login-otp"
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{8}"
                    maxLength={8}
                    autoComplete="one-time-code"
                    placeholder="Enter 8-digit code"
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    required
                    autoFocus
                  />
                </div>
                <div className="contact-field">
                  <label>Security check</label>
                  <Turnstile ref={otpCaptchaRef} onTokenChange={setOtpTurnstileToken} action="user_login" />
                </div>
                {otpError && (
                  <p className="contact-form__error" role="alert">
                    {otpError}
                  </p>
                )}
                <button
                  className={`contact-submit auth-submit ${verifyingOtp || sendingOtp ? 'auth-submit--loading' : ''}`}
                  type="submit"
                  disabled={verifyingOtp || sendingOtp || !otpChallengeToken}
                >
                  {(verifyingOtp || sendingOtp) && (
                    <span className="auth-submit__spinner" aria-hidden="true" />
                  )}
                  {verifyingOtp ? 'Verifying...' : sendingOtp ? 'Sending code...' : 'Verify Code'}
                </button>
              </form>
              <div className="auth-forgot-row" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                <button
                  type="button"
                  className="auth-forgot-link"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0 || resendingOtp || sendingOtp}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  {resendingOtp
                    ? 'Sending...'
                    : resendCooldown > 0
                      ? `Resend code in ${resendCooldown}s`
                      : 'Resend code'}
                </button>
                <button
                  type="button"
                  className="auth-forgot-link"
                  onClick={handleBackToLogin}
                  style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                >
                  Back to login
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    )
  }

  return (
    <main className="auth-page auth-page--login">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={rotatingImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Learning that moves with the industry.</h2>
            <p>
              Practical programs for educators, institutions and professionals who want
              skills that make a measurable difference.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">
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
                    Your account has been deactivated by the administrator. Please contact
                    ProAzure Academy support for reactivation.
                  </p>
                </div>
                <a className="contact-submit auth-submit auth-deactivated__contact" href="mailto:proazureacademy@gmail.com">
                  Contact Support
                </a>
              </div>
            ) : (
              <>
                <div className="auth-card__header">
                  <span className="auth-card__eyebrow">Secure portal access</span>
                  <h1>Welcome Back</h1>
                  <p>Sign in to access your ProAzure Academy account.</p>
                </div>
                <form className="auth-form" onSubmit={handleSubmit}>
                  <div className="contact-field">
                    <label htmlFor="login-identity">Email Address</label>
                    <input
                      id="login-identity"
                      name="identity"
                      type="email"
                      autoComplete="email"
                      autoCapitalize="none"
                      spellCheck={false}
                      autoFocus
                      placeholder="Enter your email address"
                      required
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="login-password">Password</label>
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      required
                    />
                  </div>
                  <div className="auth-forgot-row">
                    <a className="auth-forgot-link" href="/forgot-password">
                      Forgot Password?
                    </a>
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
                <p className="auth-card__security">
                  <span aria-hidden="true" />
                  Protected access for students, faculty and institutions
                </p>
                <p className="auth-card__footer">
                  Don&apos;t have an account? <a href="/register">Register</a>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
