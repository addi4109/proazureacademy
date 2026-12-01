import { useEffect, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth'
import AuthShell from './AuthShell.jsx'
import Turnstile from './Turnstile.jsx'
import { firebaseAuth } from '../lib/firebase.js'
import {
  checkInstituteAccountExists,
  createRegistrationApproval,
  fetchInstitutes,
  INSTITUTE_ACCOUNT_EXISTS_MESSAGE,
  isInstituteAccountExistsError,
  verifyRegistrationCaptcha,
} from '../lib/executiveTeam.js'
import { saveUserRole } from '../lib/dashboardRoutes.js'
import { INSTITUTE_PORTAL_ROLE } from '../lib/institutionAccess.js'

function getAuthErrorMessage(error) {
  if (error?.code === 'auth/email-already-in-use') return 'This email is already registered.'
  if (error?.code === 'auth/invalid-email') return 'Please enter a valid email address.'
  if (error?.code === 'auth/weak-password') return 'Password should be at least 6 characters.'
  if (error?.code === 'auth/configuration-not-found' || error?.code === 'auth/operation-not-allowed') {
    return 'Email/password sign-in is not enabled for this project. Please contact support.'
  }
  if (error?.code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in the Firebase Authentication settings.'
  }
  return error?.message || 'Could not create your account.'
}

export default function InstitutionRegisterPage() {
  const captchaRef = useRef(null)
  const approvalRetryRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [registering, setRegistering] = useState(false)
  const [formError, setFormError] = useState('')
  const [verificationEmail, setVerificationEmail] = useState('')
  const [modalMessage, setModalMessage] = useState('')
  const [checking, setChecking] = useState(false)
  const [institutes, setInstitutes] = useState([])
  const [institutesLoading, setInstitutesLoading] = useState(true)
  const [institutesError, setInstitutesError] = useState('')

  useEffect(() => {
    let active = true

    fetchInstitutes()
      .then((records) => {
        if (active) setInstitutes(records)
      })
      .catch(() => {
        if (active) setInstitutesError('Could not load the institute list. Please try again later.')
      })
      .finally(() => {
        if (active) setInstitutesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function retryPendingApproval() {
    const payload = approvalRetryRef.current
    if (!payload) return true

    try {
      await createRegistrationApproval(payload)
      approvalRetryRef.current = null
      return true
    } catch {
      return false
    }
  }

  useEffect(() => {
    if (!verificationEmail) return undefined

    let active = true

    async function checkVerification() {
      const user = firebaseAuth.currentUser
      if (!user) return

      try {
        await reload(user)
        if (!active || !user.emailVerified) return
        // Refresh the ID token so email_verified reflects the latest state.
        await user.getIdToken(true).catch(() => undefined)

        if (await retryPendingApproval()) {
          window.location.replace('/pending-approval')
        } else if (active) {
          setModalMessage(
            'Your email is verified, but your registration could not be submitted for approval. Please use the button below to try again.',
          )
        }
      } catch {
        if (active) setModalMessage('Could not check verification right now. Please try again.')
      }
    }

    checkVerification()
    const interval = window.setInterval(checkVerification, 3000)

    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [verificationEmail])

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setModalMessage('')

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()
    const email = String(data.get('email') || '').trim()
    const password = String(data.get('password') || '')
    const confirmPassword = String(data.get('confirmPassword') || '')
    const instituteId = String(data.get('instituteId') || '').trim()
    const institute = institutes.find((item) => (item.instituteId || item.id) === instituteId)
    const instituteName = institute?.instituteName || ''

    if (!name) {
      setFormError('Please enter the contact person’s full name.')
      return
    }

    if (!instituteId || !instituteName) {
      setFormError('Please select your institute.')
      return
    }

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.')
      captchaRef.current?.reset()
      return
    }

    if (!turnstileToken) {
      setFormError('Please complete the security check before registering.')
      captchaRef.current?.reset()
      return
    }

    setRegistering(true)
    let createdUser = null
    try {
      await verifyRegistrationCaptcha(turnstileToken)

      // Only one user account may be registered per institute. Check before
      // creating any account so a second registration never creates a user.
      try {
        const instituteAccount = await checkInstituteAccountExists(instituteId)
        if (instituteAccount?.exists) {
          setFormError(INSTITUTE_ACCOUNT_EXISTS_MESSAGE)
          captchaRef.current?.reset()
          return
        }
      } catch {
        // If the pre-check fails, rely on the server-side check below.
      }

      const { user } = await createUserWithEmailAndPassword(firebaseAuth, email, password)
      createdUser = user
      try {
        await updateProfile(user, { displayName: name })
        await sendEmailVerification(user)
      } catch (setupError) {
        // Don't leave an orphaned account if profile setup or verification
        // email fails; roll back the just-created Firebase account.
        try {
          await user.delete()
        } catch {
          // Best effort rollback.
        }
        createdUser = null
        throw setupError
      }
      saveUserRole(email, INSTITUTE_PORTAL_ROLE, user.uid)

      const approvalPayload = {
        name,
        email,
        role: INSTITUTE_PORTAL_ROLE,
        firebaseUid: user.uid,
        instituteId,
        instituteName,
      }

      try {
        await createRegistrationApproval(approvalPayload)
        approvalRetryRef.current = null
      } catch (approvalError) {
        if (isInstituteAccountExistsError(approvalError)) {
          // Only one user account per institute: roll back the account that
          // was just created and tell the user to log in instead.
          try {
            await user.delete()
          } catch {
            // Best effort rollback; the backend keeps a single registration.
          }
          approvalRetryRef.current = null
          setFormError(approvalError?.message || INSTITUTE_ACCOUNT_EXISTS_MESSAGE)
          captchaRef.current?.reset()
          return
        }
        // The account exists now, so retry the approval request after email
        // verification instead of silently dropping the registration.
        approvalRetryRef.current = approvalPayload
      }

      setVerificationEmail(email)
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    } finally {
      setRegistering(false)
      captchaRef.current?.reset()
    }
  }

  async function handleCheckVerification() {
    const user = firebaseAuth.currentUser
    if (!user) {
      setModalMessage('No signed-in account found. Please register again.')
      return
    }

    setChecking(true)
    setModalMessage('')
    try {
      await reload(user)
      if (!user.emailVerified) {
        setModalMessage('Your email is not verified yet. Please open the link we emailed you.')
        return
      }
      // Refresh the ID token so email_verified reflects the latest state.
      await user.getIdToken(true).catch(() => undefined)

      if (await retryPendingApproval()) {
        window.location.replace('/pending-approval')
        return
      }

      setModalMessage(
        'Your email is verified, but your registration could not be submitted for approval. Please try again.',
      )
    } catch (error) {
      setModalMessage(error?.message || 'Could not check verification right now.')
    } finally {
      setChecking(false)
    }
  }

  async function handleResendVerification() {
    const user = firebaseAuth.currentUser
    if (!user) return

    setModalMessage('')
    try {
      await sendEmailVerification(user)
      setModalMessage('A new verification link has been sent.')
    } catch (error) {
      setModalMessage(error?.message || 'Could not resend the verification link.')
    }
  }

  return (
    <AuthShell>
      <div className="auth-card__header">
        <h1>Register Your Institute</h1>
        <p>
          Create an account for your institute. Access is activated after the ProAzure Academy
          team approves the registration.
        </p>
      </div>
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="contact-field">
          <label htmlFor="institute-register-name">Contact Person</label>
          <input
            id="institute-register-name"
            name="name"
            type="text"
            placeholder="Full name of the institute contact"
            required
          />
        </div>
        <div className="contact-field">
          <label htmlFor="institute-register-institute">Institute</label>
          <select
            id="institute-register-institute"
            name="instituteId"
            defaultValue=""
            required
            disabled={institutesLoading}
          >
            <option value="" disabled>
              {institutesLoading ? 'Loading institutes...' : 'Select your institute'}
            </option>
            {institutes.map((institute) => (
              <option key={institute.id} value={institute.instituteId || institute.id}>
                {institute.instituteName}
              </option>
            ))}
            {!institutesLoading && institutes.length === 0 && (
              <option value="" disabled>
                No institutes available yet
              </option>
            )}
          </select>
          {institutesError && (
            <p className="contact-form__error" role="alert">
              {institutesError}
            </p>
          )}
          {!institutesLoading && !institutesError && institutes.length === 0 && (
            <p className="contact-form__error" role="alert">
              Your institute is not listed yet. Contact proazureacademy@gmail.com to have it added.
            </p>
          )}
        </div>
        <div className="contact-field">
          <label htmlFor="institute-register-email">Email Address</label>
          <input
            id="institute-register-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="Institute contact email"
            required
          />
        </div>
        <div className="contact-field">
          <label htmlFor="institute-register-password">Password</label>
          <input
            id="institute-register-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            required
          />
        </div>
        <div className="contact-field">
          <label htmlFor="institute-register-confirm">Confirm Password</label>
          <input
            id="institute-register-confirm"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="Confirm your password"
            required
          />
        </div>
        <div className="contact-field">
          <label>Security check</label>
          <Turnstile ref={captchaRef} onTokenChange={setTurnstileToken} action="user_register" />
        </div>
        {formError && (
          <p className="contact-form__error" role="alert">
            {formError}
          </p>
        )}
        <button
          className={`contact-submit auth-submit ${registering ? 'auth-submit--loading' : ''}`}
          type="submit"
          disabled={registering}
        >
          {registering && <span className="auth-submit__spinner" aria-hidden="true" />}
          {registering ? 'Creating account...' : 'Register'}
        </button>
      </form>
      <p className="auth-card__footer">
        Already registered? <a href="/login">Login</a>
      </p>

      {verificationEmail && (
        <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="verify-email-title">
          <div className="auth-modal__card">
            <div className="auth-modal__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
            </div>
            <h2 id="verify-email-title">Verify your email</h2>
            <p>
              We sent a verification link to <strong>{verificationEmail}</strong>. Open it to
              activate your account.
            </p>
            <p className="auth-modal__hint">
              This window stays open until your email is verified. Your registration is submitted
              for approval automatically once it is.
            </p>
            {modalMessage && (
              <p className="auth-modal__message" role="status">
                {modalMessage}
              </p>
            )}
            <div className="auth-modal__actions">
              <button
                className="contact-submit auth-submit"
                type="button"
                onClick={handleCheckVerification}
                disabled={checking}
              >
                {checking ? 'Checking...' : "I've verified"}
              </button>
              <button
                className="auth-modal__secondary"
                type="button"
                onClick={handleResendVerification}
              >
                Resend verification link
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthShell>
  )
}
