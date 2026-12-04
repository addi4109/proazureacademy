import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { firebaseAuth } from '../../lib/firebase.js'
import { getDashboardPathForRole, getUserRole } from '../../lib/dashboardRoutes.js'
import { issueServerCertificateForCourse, loadServerCertificate } from '../lib/certificates.js'
import { fetchLearningProgress } from '../lib/executiveTeam.js'
import certificateLogo from '../../assets/Proazure Academy Logo.png'
import headOfAcademySignature from '../assets/Head of Academy.png'
import ceoSignature from '../assets/CEO.png'
import ErrorState from './ErrorState.jsx'
import FacultyCertificateArticle from '../../faculty/components/FacultyCertificateArticle.jsx'
import { CertificateSkeleton } from './PortalSkeleton.jsx'

// Load the certificate, then try one issuance fallback for a course that just
// reached completion. A 409 means the course is not complete yet, which is an
// empty state, not a request failure.
async function resolveCertificate(courseId, user) {
  const certificate = await loadServerCertificate(courseId, user)
  if (certificate) return certificate

  let completedChapters = null
  try {
    const progress = await fetchLearningProgress(courseId, user)
    completedChapters = Array.isArray(progress?.completedChapters)
      ? progress.completedChapters
      : null
  } catch {
    completedChapters = null
  }

  try {
    return await issueServerCertificateForCourse(courseId, user, completedChapters)
  } catch (error) {
    if (error?.status === 404 || error?.status === 409) return null
    throw error
  }
}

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
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    let requestId = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      requestId += 1
      const currentRequest = requestId

      setCertificate(null)
      setError('')
      setLoading(true)

      if (!currentUser) {
        // Firebase may report a null session for a moment before restoring the
        // signed-in user. Briefly keep loading so the empty state never flashes
        // ahead of a certificate that is about to load.
        window.setTimeout(() => {
          if (!active || currentRequest !== requestId) return
          setLoading(false)
          setError('Please sign in again to view this certificate.')
        }, 800)
        return
      }

      resolveCertificate(courseId, currentUser)
        .then((data) => {
          if (!active || currentRequest !== requestId) return
          setCertificate(data)
        })
        .catch((requestError) => {
          if (!active || currentRequest !== requestId) return
          setCertificate(null)
          setError(requestError?.message || 'Could not load this certificate.')
        })
        .finally(() => {
          if (active && currentRequest === requestId) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [courseId, reloadKey])

  if (loading) {
    return (
      <main className="certificate-page">
        <CertificateSkeleton />
      </main>
    )
  }

  if (error) {
    return (
      <main className="certificate-page">
        <ErrorState
          title="Certificate could not be loaded"
          message={error}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
      </main>
    )
  }

  const dashboardPath = `${getDashboardPathForRole(getUserRole(firebaseAuth.currentUser))}?tab=my-learnings`

  if (!certificate) {
    return (
      <main className="certificate-page">
        <section className="certificate-page__empty">
          <h1>Certificate not generated yet</h1>
          <p>Complete all chapters of this course to generate your certificate.</p>
          <a className="certificate-page__button" href={dashboardPath}>
            Back
          </a>
        </section>
      </main>
    )
  }

  return (
    <main className="certificate-page">
      <div className="certificate-page__toolbar">
                  <a
            className="certificate-page__button certificate-page__button--secondary"
            href={dashboardPath}
          >
            Back
          </a>
        <button className="certificate-page__button" type="button" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>

      {getUserRole(firebaseAuth.currentUser) === 'Faculty' ? (
        <FacultyCertificateArticle certificate={certificate} />
      ) : (
      <article className="app-certificate">
        <span className="app-certificate__corner app-certificate__corner--top" />
        <span className="app-certificate__corner app-certificate__corner--bottom" />

        <header className="app-certificate__header">
          <img src={certificateLogo} alt="ProAzure Academy" />
        </header>

        <section className="app-certificate__body">
          <p className="app-certificate__eyebrow">ProAzure Academy · Center of Excellence</p>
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
              <img
                className="app-certificate__signature-image"
                src={headOfAcademySignature}
                alt="Head of Academy signature"
              />
              <span className="app-certificate__signature-name">Ms. Mohini Arkas</span>
              <strong>Head of Academy</strong>
            </div>

            <div className="app-certificate__signature">
              <img
                className="app-certificate__signature-image"
                src={ceoSignature}
                alt="CEO signature"
              />
              <span className="app-certificate__signature-name">Mr. Bapu Arkas</span>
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
      )}
    </main>
  )
}
