import { config } from '../config.js'
import { redact } from '../lib/redactedLogger.js'

const STORAGE_REQUEST_ERROR = 'Supabase storage request failed.'
const STORAGE_CONFIG_ERROR = 'Supabase storage is not configured.'
const MAX_PDF_BYTES = 50 * 1024 * 1024

function storageError(message, details, code) {
  const error = new Error(message)
  if (code) error.code = code
  error.details = redact(details)
  return error
}

function safeUpstreamDetail(text, status) {
  const sanitized = String(text || '')
    .replace(/https?:\/\/[^\s"'<>]+/gi, (value) => value.split('?')[0])
    .replace(/\?[^\s"'<>]*/g, '')
  return redact(`status=${Number(status) || 0}; response=${sanitized}`)
}

function normalizeBaseUrl(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

function normalizeBucket(value) {
  return String(value || '').trim().replace(/^\/+|\/+$/g, '')
}

function normalizeObjectPath(value) {
  const objectPath = String(value || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')

  if (
    !objectPath ||
    objectPath.length > 512 ||
    /[\u0000-\u001f\u007f]/.test(objectPath) ||
    objectPath.includes('\\') ||
    objectPath.split('/').some((segment) => segment === '..' || segment === '.' || !segment) ||
    !/^[A-Za-z0-9._/-]+$/.test(objectPath)
  ) {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'invalid object path',
      'supabase_storage_invalid_path',
    )
  }

  return objectPath
}

function encodeObjectPath(value) {
  return normalizeObjectPath(value)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
}

function storageSettings() {
  const supabaseUrl = normalizeBaseUrl(config.supabaseUrl)
  const serviceRoleKey = String(config.supabaseServiceRoleKey || '').trim()
  const bucket = normalizeBucket(config.supabaseBucket)

  if (!supabaseUrl || !serviceRoleKey || !bucket) {
    throw storageError(
      STORAGE_CONFIG_ERROR,
      'storage settings are incomplete',
      'supabase_storage_not_configured',
    )
  }

  if (serviceRoleKey.startsWith('sb_publishable_')) {
    throw storageError(
      STORAGE_CONFIG_ERROR,
      'service role key is publishable',
      'supabase_storage_invalid_key',
    )
  }

  return { supabaseUrl, serviceRoleKey, bucket }
}

function objectEndpoint({ supabaseUrl, bucket }, objectPath) {
  return `${supabaseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeObjectPath(objectPath)}`
}

export async function uploadPdfToSupabase(buffer, objectPath) {
  const settings = storageSettings()
  let response

  try {
    response = await fetch(objectEndpoint(settings, objectPath), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${settings.serviceRoleKey}`,
        apikey: settings.serviceRoleKey,
        'Content-Type': 'application/pdf',
        'x-upsert': 'true',
      },
      body: buffer,
    })
  } catch {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'upstream request failed',
      'supabase_storage_request_failed',
    )
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw storageError(
      STORAGE_REQUEST_ERROR,
      safeUpstreamDetail(text, response.status),
      'supabase_storage_request_failed',
    )
  }

  return {
    storageProvider: 'supabase',
    objectPath: normalizeObjectPath(objectPath),
    visibility: 'private',
  }
}

export async function fetchPdfFromSupabase(objectPath) {
  const settings = storageSettings()
  let response

  try {
    response = await fetch(objectEndpoint(settings, objectPath), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${settings.serviceRoleKey}`,
        apikey: settings.serviceRoleKey,
        Accept: 'application/pdf',
        'Cache-Control': 'no-store',
      },
      cache: 'no-store',
    })
  } catch {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'upstream request failed',
      'supabase_storage_request_failed',
    )
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw storageError(
      STORAGE_REQUEST_ERROR,
      safeUpstreamDetail(text, response.status),
      'supabase_storage_request_failed',
    )
  }

  const contentLength = Number(response.headers?.get?.('content-length'))
  if (Number.isFinite(contentLength) && contentLength > MAX_PDF_BYTES) {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'object exceeds size limit',
      'supabase_storage_object_too_large',
    )
  }

  let buffer
  try {
    buffer = Buffer.from(await response.arrayBuffer())
  } catch {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'upstream body read failed',
      'supabase_storage_request_failed',
    )
  }

  if (!buffer.length || buffer.length > MAX_PDF_BYTES) {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'invalid object size',
      'supabase_storage_object_too_large',
    )
  }

  return buffer
}

export async function deleteFileFromSupabase(objectPath) {
  const settings = storageSettings()
  let response

  try {
    response = await fetch(objectEndpoint(settings, objectPath), {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${settings.serviceRoleKey}`,
        apikey: settings.serviceRoleKey,
      },
    })
  } catch {
    throw storageError(
      STORAGE_REQUEST_ERROR,
      'upstream request failed',
      'supabase_storage_request_failed',
    )
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '')
    throw storageError(
      STORAGE_REQUEST_ERROR,
      safeUpstreamDetail(text, response.status),
      'supabase_storage_request_failed',
    )
  }
}
