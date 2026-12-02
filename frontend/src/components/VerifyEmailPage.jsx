import { useEffect, useState } from 'react'
import { applyActionCode } from 'firebase/auth'
import { firebaseAuth } from '../lib/firebase.js'
import proazureLogo from '../assets/Proazure Academy Logo.webp'

const verifyEmailStyles = `
.verify-email {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: radial-gradient(1200px 600px at 50% -10%, rgba(23,105,170,0.08), transparent 60%), #f4f6fb;
  font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
}
.verify-email__card {
  width: min(420px, 100%);
  background: #ffffff;
  border: 1px solid rgba(16,43,80,0.08);
  border-radius: 24px;
  box-shadow: 0 24px 60px rgba(16,43,80,0.12);
  padding: 44px 36px 40px;
  text-align: center;
}
.verify-email__logo {
  width: 64px;
  height: 64px;
  object-fit: contain;
  margin: 0 auto 14px;
  display: block;
}
.verify-email__name {
  margin: 0 0 28px;
  font-size: 1.15rem;
  font-weight: 750;
  letter-spacing: 0.02em;
  color: #102b50;
}
.verify-email__spinner {
  width: 52px;
  height: 52px;
  margin: 8px auto 24px;
  border-radius: 50%;
  border: 4px solid rgba(23,105,170,0.15);
  border-top-color: #1769aa;
  animation: verify-email-spin 0.8s linear infinite;
}
.verify-email__tick {
  width: 52px;
  height: 52px;
  margin: 8px auto 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(32,131,87,0.12);
  color: #208357;
  animation: verify-email-pop 0.32s ease-out;
}
.verify-email__tick svg {
  width: 28px;
  height: 28px;
}
.verify-email__title {
  margin: 0 0 8px;
  font-size: 1.3rem;
  font-weight: 750;
  color: #102b50;
}
.verify-email__message {
  margin: 0;
  font-size: 0.95rem;
  line-height: 1.6;
  color: #5c6b80;
}
.verify-email__action {
  display: inline-block;
  margin-top: 24px;
  padding: 12px 24px;
  border-radius: 12px;
  background: #102b50;
  color: #ffffff;
  text-decoration: none;
  font-weight: 650;
  font-size: 0.9rem;
}
@keyframes verify-email-spin {
  to { transform: rotate(360deg); }
}
@keyframes verify-email-pop {
  from { transform: scale(0.6); opacity: 0; }
  to { transform: scale(1); opacity: 1; }
}
`

export default function VerifyEmailPage() {
  const [status, setStatus] = useState('verifying')

  useEffect(() => {
    let active = true
    const params = new URLSearchParams(window.location.search)
    const oobCode = params.get('oobCode') || ''

    if (!oobCode) {
      setStatus('error')
      return () => {
        active = false
      }
    }

    setStatus('verifying')

    applyActionCode(firebaseAuth, oobCode)
      .then(() => {
        if (active) setStatus('verified')
      })
      .catch(() => {
        if (active) setStatus('error')
      })

    return () => {
      active = false
    }
  }, [])

  return (
    <main className="verify-email">
      <style>{verifyEmailStyles}</style>
      <section className="verify-email__card" aria-live="polite">
        <img className="verify-email__logo" src={proazureLogo} alt="ProAzure Academy logo" />
        <h1 className="verify-email__name">ProAzure Academy</h1>

        {status === 'verifying' ? (
          <>
            <div className="verify-email__spinner" role="status" aria-label="Verifying your email" />
            <h2 className="verify-email__title">Verifying your email…</h2>
            <p className="verify-email__message">Please wait while we confirm your email address.</p>
          </>
        ) : status === 'verified' ? (
          <>
            <div className="verify-email__tick" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="m5 12.5 4.5 4.5L19 7" />
              </svg>
            </div>
            <h2 className="verify-email__title">Email verified</h2>
            <p className="verify-email__message">Your email has been verified successfully. You can now log in.</p>
            <a className="verify-email__action" href="/login">Continue to login</a>
          </>
        ) : (
          <>
            <div className="verify-email__tick" aria-hidden="true" style={{ background: 'rgba(180,35,35,0.12)', color: '#b42323' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </div>
            <h2 className="verify-email__title">Verification failed</h2>
            <p className="verify-email__message">This link is invalid or has expired. Please request a new verification email.</p>
            <a className="verify-email__action" href="/login">Back to login</a>
          </>
        )}
      </section>
    </main>
  )
}
