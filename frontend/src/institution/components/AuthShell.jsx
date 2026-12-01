import loginImage from '../assets/login.jpg'

export default function AuthShell({ children }) {
  return (
    <main className="auth-page">
      <section className="auth-layout">
        <div className="auth-visual">
          <img src={loginImage} alt="" />
          <div className="auth-visual__content">
            <span className="auth-visual__eyebrow">ProAzure Academy</span>
            <h2>Institutions &amp; Educators Portal</h2>
            <p>
              Sign in to manage your institute profile, students, faculty and training programs
              in one place.
            </p>
          </div>
        </div>
        <div className="auth-panel">
          <div className="auth-card">{children}</div>
        </div>
      </section>
    </main>
  )
}
