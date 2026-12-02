import EmptyState from './EmptyState.jsx'
import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import ErrorState from './ErrorState.jsx'
import { CertificatesSkeleton } from './PortalSkeleton.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { readTabData, writeTabData } from '../../lib/tabDataCache.js'
import { syncAllCertificates } from '../lib/certificates.js'
import certificateLogo from '../assets/ProAzure Academy Logo with Spark Accent.webp'

const CERTIFICATES_CACHE = 'portal-certificates'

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
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let active = true
    let requestId = 0

    const unsubscribe = onAuthStateChanged(firebaseAuth, (currentUser) => {
      requestId += 1
      const currentRequest = requestId
      setLoadError('')

      if (!currentUser) {
        setCertificates([])
        setLoading(false)
        return
      }

      const tabData = readTabData(CERTIFICATES_CACHE, currentUser)
      if (tabData) {
        setCertificates(tabData.certificates || [])
        setLoading(false)
        return
      }

      setCertificates([])
      setLoading(true)

      syncAllCertificates(currentUser)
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
        .catch((requestError) => {
          if (!active || currentRequest !== requestId) return
          setCertificates([])
          setLoadError(requestError?.message || 'Could not load your certificates.')
        })
        .finally(() => {
          if (active && currentRequest === requestId) setLoading(false)
        })
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [reloadKey])

  const certificateList = [...certificates].sort(
    (first, second) => new Date(second.issuedAt) - new Date(first.issuedAt),
  )

  useEffect(() => {
    if (loading) return
    onCertificatesChange?.(certificateList.length)
  }, [loading, certificateList.length, onCertificatesChange])

  return (
    <section className="student-page-card my-certificates-page">
      <div className="student-card__header">
        <div>
          <span className="student-card__kicker">Certificates</span>
          <h2>My Certificates</h2>
          <p>Server-issued certificates appear here after a course reaches 100% completion.</p>
        </div>
      </div>

      {loading ? (
        <CertificatesSkeleton count={2} />
      ) : loadError ? (
        <ErrorState
          compact
          title="Certificates could not be loaded"
          message={loadError}
          onRetry={() => setReloadKey((key) => key + 1)}
        />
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
        <EmptyState
          icon="certificates"
          title="No certificates yet"
          message="Complete all chapters of a course to generate your certificate here."
        />
      )}
    </section>
  )
}


