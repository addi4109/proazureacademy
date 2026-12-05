import { useEffect, useRef, useState } from 'react'
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  updateEmail,
} from 'firebase/auth'
import educationImage from '../assets/education.jpg'
import institutionsRoleImage from '../assets/role-institution-and-educators.png'
import facultyRoleImage from '../assets/role-collaborators.png'
import studentRoleImage from '../assets/role-lerner.png'
import Turnstile from '../../components/Turnstile.jsx'
import BackButton from '../../components/BackButton.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { fetchInstitutes, verifyRegistrationCaptcha } from '../lib/executiveTeam.js'
import {
  getDashboardPathForRole,
  getUserRole,
  isApprovalRole,
} from '../../lib/dashboardRoutes.js'
import {
  loadPendingRegistration,
  savePendingRegistration,
} from '../../lib/pendingRegistration.js'
import { completePendingRegistration } from '../lib/registrationActivation.js'

const registrationRoles = [
  {
    id: 'institutions-educators',
    label: 'Institutions and Educators',
    hint: 'Register as an institution or educator',
    image: institutionsRoleImage,
  },
  {
    id: 'faculty',
    label: 'Faculty',
    hint: 'Register as a faculty member or academic contributor',
    image: facultyRoleImage,
  },
  {
    id: 'student',
    label: 'Student',
    hint: 'Register to explore programs and learning resources',
    image: studentRoleImage,
  },
]

function getAuthErrorMessage(error) {
  if (error?.code === 'auth/email-already-in-use') return 'This email is already registered.'
  if (error?.code === 'auth/invalid-email') return 'Please enter a valid email address.'
  if (error?.code === 'auth/weak-password') return 'Password should be at least 6 characters.'
  if (error?.code === 'auth/configuration-not-found' || error?.code === 'auth/operation-not-allowed') {
    return 'Firebase Email/Password sign-in is not enabled. Enable it in Firebase Console → Authentication → Sign-in method.'
  }
  if (error?.code === 'auth/unauthorized-domain') {
    return 'This domain is not authorized in Firebase Authentication settings.'
  }
  return error?.message || 'Could not create your account.'
}

const actionCodeSettings = {
  url: `${window.location.origin}/verify-email`,
  handleCodeInApp: false,
}

export default function RegisterPage() {
  const captchaRef = useRef(null)
  const [turnstileToken, setTurnstileToken] = useState('')
  const [selectedRole, setSelectedRole] = useState('')
  const [registering, setRegistering] = useState(false)
  const [formError, setFormError] = useState('')
  const [verificationEmail, setVerificationEmail] = useState('')
  const [verificationModalOpen, setVerificationModalOpen] = useState(true)
  const [correctingEmail, setCorrectingEmail] = useState(false)
  const [correctedEmail, setCorrectedEmail] = useState('')
  const [correcting, setCorrecting] = useState(false)
  const completionRef = useRef(false)
  const [modalMessage, setModalMessage] = useState('')
  const [checking, setChecking] = useState(false)
  const [approvalSubmitted, setApprovalSubmitted] = useState(false)
  const [institutes, setInstitutes] = useState([])
  const [institutesLoading, setInstitutesLoading] = useState(true)
  const [institutesError, setInstitutesError] = useState('')

  useEffect(() => {
    let active = true

    fetchInstitutes()
      .then((profiles) => {
        if (active) setInstitutes(profiles)
      })
      .catch(() => {
        if (active) setInstitutesError('Could not load institutes. Please try again later.')
      })
      .finally(() => {
        if (active) setInstitutesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function getPostVerificationPath(user = firebaseAuth.currentUser, role = '') {
    const effectiveRole = role || getUserRole(user)
    return isApprovalRole(effectiveRole)
      ? '/pending-approval'
      : getDashboardPathForRole(effectiveRole)
  }

  async function finishRegistration(user, pendingRole = '') {
    if (completionRef.current) return
    completionRef.current = true

    const done = await completePendingRegistration(user)
    if (done) {
      window.location.replace(getPostVerificationPath(user, pendingRole))
      return
    }
    completionRef.current = false
  }

  // A registration started in another tab or before a reload should still
  // resume the verification prompt instead of being silently forgotten.
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      if (!user) return

      const pending = loadPendingRegistration(user)
      if (!pending) return

      if (user.emailVerified) {
        finishRegistration(user, pending.role)
        return
      }

      setVerificationEmail(user.email || '')
      setVerificationModalOpen(true)
      setCorrectingEmail(false)
      setCorrectedEmail(user.email || '')
    })

    return unsubscribe
  }, [])

  useEffect(() => {
    if (!verificationEmail) return undefined

    let active = true
    const checkVerification = async () => {
      const user = firebaseAuth.currentUser
      if (!user) return

      try {
        await reload(user)
        if (active && user.emailVerified) {
          const pendingRole = loadPendingRegistration(user)?.role || ''
          await finishRegistration(user, pendingRole)
          if (active && !completionRef.current) {
            setModalMessage(
              'Your email is verified, but your registration could not be submitted for approval. Please try again.',
            )
          }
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

  const selectedRoleData = registrationRoles.find((role) => role.id === selectedRole)

  function handleRoleSelect(role) {
    setSelectedRole(role.id)
    setFormError('')
    setTurnstileToken('')
    captchaRef.current?.reset()
  }

  function handleChangeRole() {
    setSelectedRole('')
    setFormError('')
    setTurnstileToken('')
    captchaRef.current?.reset()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFormError('')
    setModalMessage('')

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()
    const email = String(data.get('email') || '').trim()
    const password = String(data.get('password') || '')
    const confirmPassword = String(data.get('confirmPassword') || '')
    const role = String(data.get('role') || '')
    const instituteId = String(data.get('instituteId') || '').trim()
    const institute = institutes.find(
      (item) => (item.instituteId || item.id) === instituteId,
    )
    const instituteName = institute?.instituteName || ''

    if (password !== confirmPassword) {
      setFormError('Passwords do not match.')
      captchaRef.current?.reset()
      return
    }

    if (!instituteId || !instituteName) {
      setFormError('Please select your institute.')
      captchaRef.current?.reset()
      return
    }

    if (!turnstileToken) {
      setFormError('Please complete the security check before registering.')
      captchaRef.current?.reset()
      return
    }

    setRegistering(true)
    try {
      await verifyRegistrationCaptcha(turnstileToken)
      const { user } = await createUserWithEmailAndPassword(firebaseAuth, email, password)
      await user.reload().catch(() => undefined); await sendEmailVerification(user, actionCodeSettings)
      // Keep the details on this device only. MongoDB and the Firebase profile
      // are updated after the email is verified so unverified requests never
      // appear as registered accounts.
      savePendingRegistration(
        {
          name,
          email,
          role,
          firebaseUid: user.uid,
          instituteId,
          instituteName,
        },
        user,
      )
      setApprovalSubmitted(true)
      setVerificationEmail(email)
      setVerificationModalOpen(true)
      setCorrectingEmail(false)
      setCorrectedEmail(email)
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
      setModalMessage('No active account found. Please register again.')
      return
    }

    setChecking(true)
    setModalMessage('')
    try {
      await reload(user)
      if (user.emailVerified) {
        const pendingRole = loadPendingRegistration(user)?.role || ''
        await finishRegistration(user, pendingRole)
        if (!completionRef.current) {
          setModalMessage(
            'Your email is verified, but your registration could not be submitted for approval. Please try again.',
          )
        }
      } else {
        setModalMessage('Your email is not verified yet. Please check your inbox.')
      }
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
      await user.reload().catch(() => undefined); await sendEmailVerification(user, actionCodeSettings)
      setModalMessage('A new verification link has been sent.')
    } catch (error) {
      setModalMessage(error?.message || 'Could not resend the verification link.')
    }
  }

  async function handleCorrectEmail() {
    const user = firebaseAuth.currentUser
    if (!user) {
      setModalMessage('No active account found. Please register again.')
      return
    }

    const newEmail = correctedEmail.trim()
    if (!newEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      setModalMessage('Please enter a valid email address.')
      return
    }

    setCorrecting(true)
    setModalMessage('')
    try {
      await updateEmail(user, newEmail)
      await user.reload().catch(() => undefined)
      await sendEmailVerification(user)
      const pending = loadPendingRegistration(user)
      if (pending) {
        savePendingRegistration({ ...pending, email: newEmail }, user)
      }
      setVerificationEmail(newEmail)
      setCorrectedEmail(newEmail)
      setCorrectingEmail(false)
      setModalMessage(`A new verification link has been sent to ${newEmail}.`)
    } catch (error) {
      setModalMessage(error?.message || 'Could not update the email address.')
    } finally {
      setCorrecting(false)
    }
  }

  return (
    <main className="auth-page">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={educationImage} alt="" style={{ objectFit: 'contain', objectPosition: 'center' }} />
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
          <div
            className={`auth-card auth-card--register auth-card--registration ${approvalSubmitted ? 'auth-card--registration-success' : ''}`}
          >
            {approvalSubmitted ? (
              <div className="register-success">
                <div className="register-success__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="m8 12.5 2.5 2.5L16 9.5" />
                  </svg>
                </div>
                <span className="register-success__eyebrow">Verify your email</span>
                <h1>Check your inbox</h1>
                <p>
                  Thank you for registering with ProAzure Academy. Verify your email address to
                  submit your registration for approval.
                </p>
              </div>
            ) : !selectedRoleData ? (
              <>
                <div className="auth-card__header">
                  <h1>Choose Your Role</h1>
                  <p>Select how you want to use ProAzure Academy to continue.</p>
                </div>
                <div className="role-select__grid">
                  {registrationRoles.map((role) => (
                    <button
                      className="role-select__card"
                      key={role.id}
                      type="button"
                      onClick={() => handleRoleSelect(role)}
                    >
                      <img src={role.image} alt="" />
                      <span className="role-select__card-copy">
                        <strong>{role.label}</strong>
                        <small>{role.hint}</small>
                      </span>
                      <span className="role-select__card-arrow" aria-hidden="true">
                        →
                      </span>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="auth-card__header auth-card__header--with-back">
                  <div className="auth-card__header-copy">
                    <h1>Create Account</h1>
                    <p>
                      Registering as{' '}
                      <strong className="role-select__current">{selectedRoleData.label}</strong>.
                    </p>
                  </div>
                  <button
                    className="auth-card__back"
                    type="button"
                    onClick={handleChangeRole}
                    aria-label="Back to role selection"
                  >
                    ← Back
                  </button>
                </div>
                <form className="auth-form" onSubmit={handleSubmit}>
                  <input type="hidden" name="role" value={selectedRoleData.label} />
                  <div className="contact-field">
                    <label htmlFor="register-name">Full Name</label>
                    <input
                      id="register-name"
                      name="name"
                      type="text"
                      placeholder="Enter your full name"
                      required
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="register-institute">Select Your Institute</label>
                    <select
                      id="register-institute"
                      name="instituteId"
                      defaultValue=""
                      required
                      disabled={institutesLoading}
                    >
                      <option value="" disabled>
                        {institutesLoading ? 'Loading institutes...' : 'Select your institute'}
                      </option>
                      {institutes.map((institute) => (
                        <option
                          key={institute.id}
                          value={institute.instituteId || institute.id}
                        >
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
                      <p className="contact-form__error register-institute__error" role="alert">
                        {institutesError}
                      </p>
                    )}
                  </div>
                  <div className="contact-field">
                    <label htmlFor="register-email">Email Address</label>
                    <input
                      id="register-email"
                      name="email"
                      type="email"
                      placeholder="Enter your email address"
                      required
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="register-password">Password</label>
                    <input
                      id="register-password"
                      name="password"
                      type="password"
                      placeholder="Create a password"
                      required
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="register-confirm-password">Confirm Password</label>
                    <input
                      id="register-confirm-password"
                      name="confirmPassword"
                      type="password"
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
              </>
            )}
          </div>
        </div>
      </section>

      {verificationEmail && verificationModalOpen && (
        <div className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="verify-email-title">
          <div className="auth-modal__card" style={{ position: 'relative' }}>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setVerificationModalOpen(false)}
              style={{
                position: 'absolute',
                top: '0.75rem',
                right: '0.75rem',
                background: 'transparent',
                border: 'none',
                fontSize: '1.25rem',
                lineHeight: 1,
                cursor: 'pointer',
                color: '#64748b',
              }}
            >
              ×
            </button>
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
              This popup stays open until you verify your email. Your account will be activated
              automatically once verified.
            </p>
            {correctingEmail ? (
              <div style={{ marginTop: '0.75rem' }}>
                <input
                  type="email"
                  value={correctedEmail}
                  onChange={(event) => setCorrectedEmail(event.target.value)}
                  placeholder="Correct email address"
                  style={{
                    width: '100%',
                    padding: '0.6rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    marginBottom: '0.5rem',
                    boxSizing: 'border-box',
                  }}
                />
                <div className="auth-modal__actions">
                  <button
                    className="contact-submit auth-submit"
                    type="button"
                    onClick={handleCorrectEmail}
                    disabled={correcting}
                  >
                    {correcting ? 'Updating...' : 'Update & resend'}
                  </button>
                  <button
                    className="auth-modal__secondary"
                    type="button"
                    onClick={() => setCorrectingEmail(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <p className="auth-modal__hint">
                Wrong email?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setCorrectedEmail(verificationEmail)
                    setCorrectingEmail(true)
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#2563eb',
                    cursor: 'pointer',
                    padding: 0,
                    font: 'inherit',
                    textDecoration: 'underline',
                  }}
                >
                  Correct it
                </button>
              </p>
            )}
            {modalMessage && (
              <p className="auth-modal__message" role="status">
                {modalMessage}
              </p>
            )}
            <div className="auth-modal__actions">
              <button className="contact-submit auth-submit" type="button" onClick={handleCheckVerification} disabled={checking}>
                {checking && <span className="auth-submit__spinner" aria-hidden="true" />}
                {checking ? 'Verifying...' : "I've verified"}
              </button>
              <button className="auth-modal__secondary" type="button" onClick={handleResendVerification}>
                Resend verification link
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  )
}

