import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { issueServerCertificateForCourse, loadServerCertificate } from '../lib/certificates.js'
import certificateLogo from '../assets/ProAzure Academy Logo with Spark Accent.webp'

function formatIssueDate(issuedAt) {
  if (!issuedAt) return '—'

  const date = new Date(issuedAt)
  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function CertificatePage({ courseId }) {
  const [certificate, setCertificate] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!active) return

      if (!currentUser) {
        setCertificate(null)
        setLoading(false)
        return
      }

      setLoading(true)
      loadServerCertificate(courseId, currentUser)
        // Reading a certificate for a 100% course should never leave the page
        // empty just because issuance was missed earlier; the server rejects
        // this when the course is not actually complete.
        .then((data) => data || issueServerCertificateForCourse(courseId, currentUser))
        .then((data) => {
          if (active) setCertificate(data)
        })
        .catch(() => {
          if (active) setCertificate(null)
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [courseId])

  if (loading) {
    return (
      <main className="certificate-page">
        <div className="certificate-page__loading">
          <span className="certificate-page__spinner" />
          <p>Loading certificate...</p>
        </div>
      </main>
    )
  }

  if (!certificate) {
    return (
      <main className="certificate-page">
        <section className="certificate-page__empty">
          <h1>Certificate not generated yet</h1>
          <p>Complete all chapters of this course to generate your certificate.</p>
          <a className="certificate-page__button" href={`/courses/${encodeURIComponent(courseId)}`}>
            Back to Course
          </a>
        </section>
      </main>
    )
  }

  return (
    <main className="certificate-page">
      <div className="certificate-page__toolbar">
        <a className="certificate-page__button certificate-page__button--secondary" href={`/courses/${encodeURIComponent(courseId)}`}>
          Back to Course
        </a>
        <button className="certificate-page__button" type="button" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      <article className="app-certificate">
        <img className="app-certificate__watermark" src={certificateLogo} alt="" />
        <span className="app-certificate__corner app-certificate__corner--top" />
        <span className="app-certificate__corner app-certificate__corner--bottom" />

        <header className="app-certificate__header">
          <img src={certificateLogo} alt="ProAzure Academy" />
        </header>

        <section className="app-certificate__body">
          <p className="app-certificate__eyebrow">ProAzure Academy · Certificate of Excellence</p>
          <h1>Certificate of Completion</h1>
          <p className="app-certificate__presentation">This certificate is proudly presented to</p>
          <h2>{certificate.learnerName}</h2>
          <p className="app-certificate__completion-text">
            for successfully completing all chapters and requirements of
          </p>
          <h3>{certificate.courseTitle}</h3>

          <div className="app-certificate__meta">
            <div>
              <span>Certificate ID</span>
              <strong>{certificate.certificateNumber}</strong>
            </div>
            <div>
              <span>Date of Issue</span>
              <strong>{formatIssueDate(certificate.issuedAt)}</strong>
            </div>
            <div>
              <span>Course Completion</span>
              <strong>100%</strong>
            </div>
          </div>

          <div className="app-certificate__signatures">
            <div className="app-certificate__signature">
              <span className="app-certificate__signature-name">Mohini Arkas</span>
              <strong>Head of Academy</strong>
            </div>

            <div className="app-certificate__signature">
              <span className="app-certificate__signature-name">Bapu Arkas</span>
              <strong>CEO</strong>
            </div>
          </div>

        </section>

        <footer className="app-certificate__footer">
          <span>proazureacademy@gmail.com</span>
          <div className="app-certificate__footer-center">
            <p className="app-certificate__verification">
              Verify this certificate with ProAzure Academy using Certificate ID{' '}
              <strong>{certificate.certificateNumber}</strong>.
            </p>
          </div>
          <span>Pune, Maharashtra, India</span>
        </footer>
      </article>
    </main>
  )
}
