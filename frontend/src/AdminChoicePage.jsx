// Two separate admin areas. Shown at `/admin/login`.
export default function AdminChoicePage() {
  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-panel">
          <div className="auth-card" style={{ maxWidth: 560 }}>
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
                  Main website admin panel (`/admin` website)
                </span>
              </a>

              <a
                className="contact-submit auth-submit"
                href="/admin/login/portal"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none' }}
              >
                <strong>Login as portal admin</strong>
                <span style={{ display: 'block', fontSize: '0.85em', opacity: 0.85 }}>
                  Separate portal admin (`apps/admin-portal`)
                </span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
