import loginImage from './admin/assets/admin-login.jpg'
import BackButton from './components/BackButton.jsx'

// Two separate admin areas. Shown at `/admin/login`.
// Layout mirrors AdminLoginPage: left image, right choice cards.
export default function AdminChoicePage() {
  return (
    <main className="auth-page">
      <BackButton />
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Administrator access.</h2>
            <p>Choose a separate admin area. Website admin and portal admin are distinct.</p>
          </div>
        </div>

        <div className="auth-panel">
          <div className="auth-card auth-card--admin-choice">
            <div className="auth-card__header">
              <h1>Admin Login</h1>
              <p>Choose which admin area to open. Website admin and portal admin are separate.</p>
            </div>

            <div className="admin-choice">
              <a className="admin-choice__card" href="/admin/login/website">
                <span className="admin-choice__icon admin-choice__icon--website" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3.6 9h16.8M3.6 15h16.8" />
                    <path d="M12 3c2.4 2.4 3.6 5.4 3.6 9s-1.2 6.6-3.6 9c-2.4-2.4-3.6-5.4-3.6-9S9.6 5.4 12 3Z" />
                  </svg>
                </span>
                <span className="admin-choice__body">
                  <span className="admin-choice__label">Login as website admin</span>
                  <span className="admin-choice__desc">Main website admin panel</span>
                </span>
                <span className="admin-choice__cta" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </a>

              <a className="admin-choice__card" href="/admin/login/portal">
                <span className="admin-choice__icon admin-choice__icon--portal" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3 4.5 6v5.4c0 4.3 3 7.9 7.5 9.6 4.5-1.7 7.5-5.3 7.5-9.6V6L12 3Z" />
                    <path d="m8.7 12 2.2 2.2 4.4-4.4" />
                  </svg>
                </span>
                <span className="admin-choice__body">
                  <span className="admin-choice__label">Login as portal admin</span>
                  <span className="admin-choice__desc">Separate portal admin</span>
                </span>
                <span className="admin-choice__cta" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
