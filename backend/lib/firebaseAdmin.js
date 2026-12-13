import '../config.js'
import { readFileSync } from 'node:fs'
import { isAbsolute, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cert, getApps, initializeApp } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { getStorage } from 'firebase-admin/storage'
import { logServerError } from './redactedLogger.js'

const FIREBASE_NOT_CONFIGURED_ERROR = 'Firebase Admin is not configured.'
const FIREBASE_DELETE_ERROR = 'Could not delete Firebase Auth user.'

let firebaseAuthClient = null
let initializationError = ''

function sanitizeLogMessage(value) {
  return String(value || '').replace(/\?[^\s]*/g, '')
}

function loggableError(error, fallbackMessage) {
  return {
    name: error?.name || 'Error',
    code: error?.code || '',
    status: error?.status,
    message: sanitizeLogMessage(error?.message || fallbackMessage),
    details: '',
  }
}

function setInitializationError(message, error) {
  if (!initializationError) {
    logServerError('firebase_admin_init_failed', loggableError(error, message), null)
  }
  initializationError = message
}

function validateServiceAccount(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    setInitializationError('Firebase service account JSON must be an object.')
    return null
  }
  if (!value.project_id || !value.client_email || !value.private_key) {
    setInitializationError('Firebase service account JSON must contain project_id, client_email and private_key.')
    return null
  }
  return value
}

function parseServiceAccountJson(value) {
  try {
    return validateServiceAccount(JSON.parse(value))
  } catch (error) {
    setInitializationError('Firebase service account JSON is invalid.', error)
    return null
  }
}

function readServiceAccount() {
  const inline = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim()
  if (inline) return parseServiceAccountJson(inline)

  const serviceAccountPath = String(
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      'firebase-service-account.json',
  ).trim()

  // Tolerate pasting the service-account JSON into the *_PATH var too.
  if (serviceAccountPath.startsWith('{')) {
    return parseServiceAccountJson(serviceAccountPath)
  }

  if (serviceAccountPath) {
    try {
      const backendRoot = fileURLToPath(new URL('..', import.meta.url))
      const resolvedPath = isAbsolute(serviceAccountPath)
        ? serviceAccountPath
        : resolve(backendRoot, serviceAccountPath)
      const contents = readFileSync(resolvedPath, 'utf8')
      return parseServiceAccountJson(contents)
    } catch (error) {
      setInitializationError('Firebase service account could not be read.', error)
      return null
    }
  }

  setInitializationError(FIREBASE_NOT_CONFIGURED_ERROR)
  return null
}

function getFirebaseAuthClient() {
  if (firebaseAuthClient) {
    initializationError = ''
    return firebaseAuthClient
  }

  try {
    if (getApps().length) {
      firebaseAuthClient = getAuth(getApps()[0])
      initializationError = ''
      return firebaseAuthClient
    }

    const serviceAccount = readServiceAccount()
    if (!serviceAccount) return null

        const storageBucket = String(process.env.FIREBASE_STORAGE_BUCKET || '').trim()
    firebaseAuthClient = getAuth(
      initializeApp({
        credential: cert(serviceAccount),
        ...(storageBucket ? { storageBucket } : {}),
      }),
    )
    initializationError = ''
    return firebaseAuthClient
  } catch (error) {
    setInitializationError('Firebase Admin could not be initialized.', error)
    return null
  }
}

export function getFirebaseAdminStatus() {
  const ready = Boolean(getFirebaseAuthClient())
  return {
    ready,
    error: ready ? '' : initializationError || FIREBASE_NOT_CONFIGURED_ERROR,
  }
}

function envFlagEnabled(name, defaultValue) {
  const raw = process.env[name]
  if (raw === undefined || raw === null || String(raw).trim() === '') return defaultValue
  return !/^(false|0|no|off)$/i.test(String(raw).trim())
}

export async function verifyFirebaseIdToken(idToken, { requireEmailVerification = true } = {}) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  // Revoke-aware verification can be toggled with FIREBASE_CHECK_REVOKED (default on).
  const checkRevoked = envFlagEnabled('FIREBASE_CHECK_REVOKED', true)

  return auth.verifyIdToken(idToken, checkRevoked).then(async (decoded) => {
    // Check if the user's account is disabled
    try {
      const userRecord = await auth.getUser(decoded.uid)
      if (userRecord.disabled) {
        const err = new Error('User account is disabled')
        err.code = 'account_disabled'
        throw err
      }
    } catch (e) {
      // If we cannot fetch user info, rethrow the original verification error
      throw e
    }
    // Enforce email verification. Only an explicit verified email passes;
    // tokens without a verified email are rejected when verification is required.
    if (requireEmailVerification && decoded.email_verified !== true) {
      const err = new Error('Email not verified')
      err.code = 'email_not_verified'
      throw err
    }
    return decoded
  })
}

export async function generateFirebaseEmailVerificationLink(email, actionCodeSettings = {}) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  return auth.generateEmailVerificationLink(
    String(email || '').trim().toLowerCase(),
    actionCodeSettings && typeof actionCodeSettings === 'object' ? actionCodeSettings : {},
  )
}

export async function getFirebaseUser(uid) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  return auth.getUser(String(uid || '').trim())
}

export async function findFirebaseUserByEmail(email) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  return auth.getUserByEmail(String(email || '').trim().toLowerCase())
}

export async function updateFirebasePassword(uid, password) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  await auth.updateUser(String(uid || '').trim(), { password: String(password) })
}

export async function revokeFirebaseRefreshTokens(uid) {
  const auth = getFirebaseAuthClient()
  if (!auth) return false

  await auth.revokeRefreshTokens(String(uid || '').trim())
  return true
}

export async function createFirebaseCustomToken(uid, claims = {}) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    const error = new Error(FIREBASE_NOT_CONFIGURED_ERROR)
    error.code = 'firebase_not_configured'
    throw error
  }

  return auth.createCustomToken(String(uid || '').trim(), claims)
}

export async function deleteFirebaseAuthUser({ uid, email }) {
  const auth = getFirebaseAuthClient()
  if (!auth) {
    return { ok: false, status: 'not_configured', error: FIREBASE_NOT_CONFIGURED_ERROR }
  }

  const normalizedUid = String(uid || '').trim()
  const normalizedEmail = String(email || '').trim().toLowerCase()

  if (!normalizedUid && !normalizedEmail) {
    return { ok: false, status: 'not_found', error: 'No Firebase identity found for this user.' }
  }

  try {
    let targetUid = normalizedUid
    if (!targetUid) {
      const firebaseUser = await auth.getUserByEmail(normalizedEmail)
      targetUid = firebaseUser.uid
    }

    await auth.deleteUser(targetUid)
    return { ok: true, status: 'deleted' }
  } catch (error) {
    logServerError('firebase_auth_delete_failed', loggableError(error, FIREBASE_DELETE_ERROR), null)

    if (error?.code === 'auth/user-not-found') {
      return { ok: true, status: 'not_found' }
    }

    return { ok: false, status: 'failed', error: FIREBASE_DELETE_ERROR }
  }
}

export function getFirebaseStorageBucket() {
  const auth = getFirebaseAuthClient()
  if (!auth) return null

  const bucketName = String(process.env.FIREBASE_STORAGE_BUCKET || '').trim()
  try {
    const storage = getStorage()
    return bucketName ? storage.bucket(bucketName) : storage.bucket()
  } catch {
    return null
  }
}
