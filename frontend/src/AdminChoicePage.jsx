import loginImage from './admin/assets/login.jpg'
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
          <div className="auth-card">
            <div className="auth-card__header">
              <h1>Admin Login</h1>
              <p>Choose which admin area to open. Website admin and portal admin are separate.</p>
            </div>

            <div style={{ display: 'grid', gap: '1rem', marginTop: '1rem' }}>
              <a
                className="contact-submit auth-submit"
                href="/admin/login/website"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
              >
                <strong>Login as website admin</strong>
                <span style={{ display: 'block', fontSize: '0.85em', opacity: 0.85 }}>
                  Main website admin panel
                </span>
              </a>

              <a
                className="contact-submit auth-submit"
                href="/admin/login/portal"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
              >
                <strong>Login as portal admin</strong>
                <span style={{ display: 'block', fontSize: '0.85em', opacity: 0.85 }}>
                  Separate portal admin
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
