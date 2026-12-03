import { useRef, useState } from 'react'
import { signInWithEmailAndPassword, signOut } from 'firebase/auth'
import loginImage from '../assets/login-books.jpg'
import Turnstile from './Turnstile.jsx'
import BackButton from './BackButton.jsx'
import { firebaseAuth } from '../lib/firebase.js'
import {
  createPortalHandoff,
  fetchMyInstituteProfile,
  fetchRegistrationStatus,
  loadProfileFromDb,
  verifyLoginCaptcha,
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
  const captchaRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [accountDeactivated, setAccountDeactivated] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')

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
      const [captchaResult, signInResult] = await Promise.allSettled([
        verifyLoginCaptcha(turnstileToken),
        signInWithEmailAndPassword(firebaseAuth, email, password),
      ])

      if (captchaResult.status === 'rejected') {
        if (signInResult.status === 'fulfilled') {
          await signOut(firebaseAuth).catch(() => undefined)
        }
        throw captchaResult.reason
      }

      if (signInResult.status === 'rejected') throw signInResult.reason

      const { user } = signInResult.value

      if (!user.emailVerified) {
        await signOut(firebaseAuth)
        setFormError('Please verify your email before logging in.')
        return
      }

      const role = getUserRole({ email: user.email || email, uid: user.uid })
      const needsApproval = isApprovalRole(role)

      const [profileResult, approvalResult] = await Promise.allSettled([
        loadProfileFromDb(getAccountId({ email: user.email || email, uid: user.uid })),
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

      const userSteps = [
        Boolean(profile?.image),
        Boolean(profile?.name?.trim()),
        Boolean(profile?.phone?.trim()),
        Boolean(profile?.location?.trim()),
        Boolean(profile?.bio?.trim()),
        Boolean(profile?.options?.length),
      ]
      let profileIncomplete = !userSteps.every(Boolean)
      if (effectiveRole === 'Institutions and Educators') {
        try {
          const instituteProfile = await fetchMyInstituteProfile({
            email: user.email || email,
            uid: user.uid,
          })
          const instituteSteps = [
            Boolean(instituteProfile?.logoUrl),
            Boolean(instituteProfile?.instituteName),
            Boolean(instituteProfile?.instituteType),
            Boolean(instituteProfile?.instituteCode),
            Boolean(instituteProfile?.establishedYear),
            Boolean(instituteProfile?.affiliatedUniversityBoard),
            Boolean(instituteProfile?.location),
            Boolean(instituteProfile?.departments),
            Boolean(instituteProfile?.coursesOffered),
          ]
          profileIncomplete = !instituteSteps.every(Boolean)
        } catch {
          profileIncomplete = true
        }
      }

      const portalUrl = getPortalUrlForRole(effectiveRole)
      if (portalUrl) {
        const portalId = getPortalIdForRole(effectiveRole)
        const handoffState = createHandoffState()
        try {
          const { customToken } = await createPortalHandoff({
            state: handoffState,
            portal: portalId,
          })
          const target = new URL(portalUrl)
          if (profileIncomplete) target.search = '?tab=profile'
          target.hash = new URLSearchParams({
            handoff: customToken,
            role: effectiveRole,
            state: handoffState,
            portal: portalId,
          }).toString()
          window.location.replace(target.toString())
          return
        } catch {
          // Fall back to the same-origin dashboard path when handoff is unavailable.
        }
      }

      window.location.replace(
        getDashboardPathForRole(effectiveRole) +
          (profileIncomplete ? '?tab=profile' : ''),
      )
    } catch (error) {
      setFormError(getLoginErrorMessage(error))
    } finally {
      setSubmitting(false)
      captchaRef.current?.reset()
    }
  }

  return (
    <main className="auth-page auth-page--login">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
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
                      placeholder="Enter your email address"
                      required
                    />
                  </div>
                  <div className="contact-field">
                    <div className="auth-label-row">
                      <label htmlFor="login-password">Password</label>
                      <a className="auth-forgot-link" href="/forgot-password">
                        Forgot password?
                      </a>
                    </div>
                    <input
                      id="login-password"
                      name="password"
                      type="password"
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
