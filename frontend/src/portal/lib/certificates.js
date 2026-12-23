import { firebaseAuth } from '../../lib/firebase.js'
import {
  fetchServerCertificate,
  fetchServerCertificates,
  issueServerCertificate,
  verifyCertificateNumber,
} from './executiveTeam.js'
import { getScopedStorageKey } from '../../lib/userData.js'
import { clearTabData } from '../../lib/tabDataCache.js'

export const CERTIFICATE_KEY = 'proazure-certificates'

const certificatesByUser = new Map()
const certificateSyncRequests = new Map()

function readCertificates(user = firebaseAuth.currentUser) {
  const stored = certificatesByUser.get(getScopedStorageKey(CERTIFICATE_KEY, user))
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return {}
  return stored
}

function writeCertificates(certificates, user = firebaseAuth.currentUser) {
  certificatesByUser.set(getScopedStorageKey(CERTIFICATE_KEY, user), certificates)
}

function storeCertificate(courseId, certificate, user) {
  const certificates = readCertificates(user)
  certificates[String(courseId)] = certificate
  writeCertificates(certificates, user)
  // A newly issued certificate must not be hidden by an older cached tab.
  clearTabData('portal-certificates', user)
  clearTabData('faculty-certificates', user)
  return certificate
}

function removeLegacyCertificateStorage(user) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(getScopedStorageKey(CERTIFICATE_KEY, user))
  } catch {
    return undefined
  }
}

export function loadCertificates(user = firebaseAuth.currentUser) {
  return readCertificates(user)
}

export function getCertificateCount(user = firebaseAuth.currentUser) {
  return Object.keys(readCertificates(user)).length
}

export function loadCertificate(courseId, user = firebaseAuth.currentUser) {
  if (!courseId) return null
  return readCertificates(user)[String(courseId)] || null
}

export function saveCertificate(certificate, user = firebaseAuth.currentUser) {
  if (!certificate?.courseId) return null
  return storeCertificate(certificate.courseId, certificate, user)
}

export function generateCertificateForCourse(course, user = firebaseAuth.currentUser) {
  if (!course?.id) return null
  return loadCertificate(course.id, user)
}

export async function syncCertificates(courseIds, user = firebaseAuth.currentUser) {
  if (!user) {
    certificatesByUser.clear()
    removeLegacyCertificateStorage(user)
    return {}
  }

  const ids = Array.isArray(courseIds) ? courseIds : []
  // Fetch every certificate together instead of waiting for each one in turn.
  const certificates = await Promise.all(
    ids.map((courseId) => fetchServerCertificate(courseId, user)),
  )
  certificates.forEach((certificate) => {
    if (certificate) storeCertificate(certificate.courseId, certificate, user)
  })

  removeLegacyCertificateStorage(user)
  return readCertificates(user)
}

// One request for the student's whole certificate list instead of one request
// per enrolled course. Concurrent callers share the same request.
export function syncAllCertificates(user = firebaseAuth.currentUser) {
  if (!user) {
    certificatesByUser.clear()
    removeLegacyCertificateStorage(user)
    return Promise.resolve({})
  }

  const key = getScopedStorageKey(CERTIFICATE_KEY, user)
  if (certificateSyncRequests.has(key)) return certificateSyncRequests.get(key)

  const pending = fetchServerCertificates(user)
    .then((certificates) => {
      const next = {}
      certificates.forEach((certificate) => {
        if (certificate?.courseId) next[String(certificate.courseId)] = certificate
      })

      writeCertificates(next, user)
      clearTabData('portal-certificates', user)
      removeLegacyCertificateStorage(user)
      return next
    })
    .finally(() => certificateSyncRequests.delete(key))

  certificateSyncRequests.set(key, pending)
  return pending
}

export async function loadServerCertificate(courseId, user = firebaseAuth.currentUser) {
  const certificate = await fetchServerCertificate(courseId, user)
  return certificate ? storeCertificate(courseId, certificate, user) : null
}

export async function issueServerCertificateForCourse(
  courseId,
  user = firebaseAuth.currentUser,
  completedChapters = null,
) {
  const certificate = await issueServerCertificate(courseId, user, completedChapters)
  return certificate ? storeCertificate(courseId, certificate, user) : null
}

export { fetchServerCertificate, verifyCertificateNumber as verifyServerCertificate }
