import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { readTabData, writeTabData } from '../../lib/tabDataCache.js'
import { syncLearningState } from '../lib/executiveTeam.js'
import { syncCertificates } from '../../portal/lib/certificates.js'
import certificateLogo from '../assets/ProAzure Academy Logo with Spark Accent.webp'

const CERTIFICATES_CACHE = 'faculty-certificates'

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

function normalizeCertificates(value) {
  const source = Array.isArray(value) ? value : value?.certificates || value
  if (Array.isArray(source)) return source.filter(Boolean)
  return Object.values(source || {}).filter(Boolean)
}

export default function MyCertificatesPage({ onCertificatesChange }) {
  const cached = readTabData(CERTIFICATES_CACHE)
  const [certificates, setCertificates] = useState(cached?.certificates || [])
  const [loading, setLoading] = useState(!cached)

  useEffect(() => {
    let active = true
    let requestId = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      requestId += 1
      const currentRequest = requestId

      setCertificates([])
      setLoading(true)

      if (!currentUser) {
        setLoading(false)
        return
      }

      const tabData = readTabData(CERTIFICATES_CACHE, currentUser)
      if (tabData) {
        setCertificates(tabData.certificates || [])
        setLoading(false)
        return
      }

      syncLearningState(currentUser)
        .then((learning) => {
          if (!active || currentRequest !== requestId) return null
          const enrolledIds = Array.isArray(learning?.enrolledCourseIds)
            ? learning.enrolledCourseIds.map(String)
            : []
          return syncCertificates(enrolledIds, currentUser)
        })
        .then((data) => {
          if (!active || currentRequest !== requestId) return
          if (!data) return
          const nextCertificates = normalizeCertificates(data)
          setCertificates(nextCertificates)
          writeTabData(
            CERTIFICATES_CACHE,
            { certificates: nextCertificates },
            currentUser,
          )
        })
        .catch(() => {
          if (!active || currentRequest !== requestId) return
          setCertificates([])
        })
        .finally(() => {
          if (active && currentRequest === requestId) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const certificateList = [...certificates].sort(
    (first, second) => new Date(second.issuedAt) - new Date(first.issuedAt),
  )

  useEffect(() => {
    if (loading) return
    onCertificatesChange?.(certificateList.length)
  }, [loading, certificateList.length, onCertificatesChange])

  return (
    <section className="student-page-card my-certificates-page">
      {loading && <DashboardPageLoader label="Loading certificates..." />}
      <div className="student-card__header">
        <div>
          <span className="student-card__kicker">Certificates</span>
          <h2>My Certificates</h2>
          <p>Server-issued certificates appear here after a course reaches 100% completion.</p>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading certificates..." />
      ) : certificateList.length ? (
        <div className="my-certificates-page__grid">
          {certificateList.map((certificate) => (
            <article className="my-certificates-page__card" key={certificate.courseId || certificate.certificateNumber}>
              <div className="my-certificates-page__preview">
                <img src={certificateLogo} alt="" />
                <span>Certificate of Completion</span>
                <strong>{certificate.learnerName}</strong>
                <small>{certificate.courseTitle}</small>
              </div>
              <h3>{certificate.courseTitle}</h3>
              <p>
                Issued on <strong>{formatIssueDate(certificate.issuedAt)}</strong>
              </p>
              <small>ID: {certificate.certificateNumber}</small>
              <a
                className="my-certificates-page__link"
                href={`/certificate/${encodeURIComponent(certificate.courseId)}`}
              >
                View Certificate
              </a>
            </article>
          ))}
        </div>
      ) : (
        <div className="my-certificates-page__empty" role="status">
          <span className="my-certificates-page__empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 3h12a1 1 0 0 1 1 1v15l-3.5-2-3.5 2-3.5-2L5 19V4a1 1 0 0 1 1-1z" />
              <path d="m9 10 2 2 4-4" />
            </svg>
          </span>
          <h3>No certificates yet</h3>
          <p>Complete all chapters of a course to generate your certificate here.</p>
        </div>
      )}
    </section>
  )
}
