import * as s3 from './s3StorageService.js'
import { getRequestBaseUrl } from '../lib/requestContext.js'

export function getStorageProvider() {
  return 's3'
}

function configuredBaseUrl() {
  return String(
    process.env.API_BASE_URL ||
      process.env.BACKEND_URL ||
      process.env.PUBLIC_API_URL ||
      '',
  )
    .trim()
    .replace(/\/+$/, '')
}

function resolveBaseUrl() {
  const fromRequest = getRequestBaseUrl()
  if (fromRequest) return fromRequest
  return configuredBaseUrl()
}

function isLocalHost(hostname) {
  const host = String(hostname || '').toLowerCase()
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]'
}

// Browsers block http:// images on an https:// page. The backend runs behind
// CloudFront, API Gateway and an ALB, so req.protocol can still be http even
// when the caller used https. Always upgrade non-local URLs to https.
function toHttps(value) {
  try {
    const parsed = new URL(value)
    if (parsed.protocol === 'http:' && !isLocalHost(parsed.hostname)) {
      parsed.protocol = 'https:'
      return parsed.toString()
    }
    return value
  } catch {
    return value
  }
}

function toAbsolute(pathname) {
  const base = resolveBaseUrl()
  return base ? toHttps(`${base}${pathname}`) : pathname
}

function isPresignedS3Url(value) {
  try {
    const parsed = new URL(value)
    const host = String(parsed.hostname || '').toLowerCase()
    const search = String(parsed.search || '').toLowerCase()
    if (search.includes('x-amz-algorithm') || search.includes('x-amz-signature')) return true
    if (host.includes('s3') || host.includes('amazonaws.com')) return true
    return false
  } catch {
    return false
  }
}

function extractKeyFromUrl(value) {
  try {
    const parsed = new URL(value)
    const pathname = String(parsed.pathname || '').replace(/^\/+/, '')
    if (!pathname) return ''
    return decodeURIComponent(pathname)
  } catch {
    return ''
  }
}

export function imageUrlForKey(keyOrUrl) {
  const value = String(keyOrUrl || '').trim()
  if (!value) return ''

  if (value.startsWith('/api/images/')) {
    return toAbsolute(value)
  }

  if (/^https?:\/\//i.test(value)) {
    if (isPresignedS3Url(value)) {
      const key = extractKeyFromUrl(value)
      if (key && !key.includes('..')) {
        return toAbsolute(`/api/images/${key}`)
      }
    }
    return toHttps(value)
  }

  if (value.includes('..')) return ''
  return toAbsolute(`/api/images/${value}`)
}

async function withLegacyFields(result) {
  const key = result?.key
  const secureUrl = imageUrlForKey(key)
  return {
    ...result,
    secure_url: secureUrl,
    public_id: key,
    url: secureUrl,
  }
}

export async function uploadImage(buffer, publicId) {
  const key = s3.buildObjectKey({ category: 'images', ownerId: publicId, originalName: `${publicId}.png` })
  const result = await s3.uploadBufferToS3({ key, buffer, contentType: 'image/png' })
  return withLegacyFields(result)
}

export async function uploadAsset(buffer, publicId, resourceType = 'image') {
  const key = s3.buildObjectKey({ category: 'assets', ownerId: publicId, originalName: String(publicId || 'asset') })
  const result = await s3.uploadBufferToS3({ key, buffer, contentType: resourceType === 'video' ? 'video/mp4' : 'image/png' })
  return withLegacyFields(result)
}

export async function deleteImage(keyOrId) {
  return s3.deleteObjectFromS3(keyOrId)
}

export async function uploadPdf(buffer, objectPath) {
  const key = s3.buildObjectKey({ category: 'pdfs', ownerId: objectPath, originalName: 'document.pdf' })
  return s3.uploadBufferToS3({ key, buffer, contentType: 'application/pdf' })
}

export async function fetchPdf(key) {
  return s3.fetchObjectFromS3(key)
}

export async function deleteFile(key) {
  return s3.deleteObjectFromS3(key)
}

export async function getDownloadUrl(key, options = {}) {
  return s3.getPresignedDownloadUrl({ key, expiresIn: options.expiresIn, downloadName: options.downloadName })
}

export async function getUploadUrl(params) {
  const key = s3.buildObjectKey(params)
  const url = await s3.getPresignedUploadUrl({ key, contentType: params.contentType })
  return { url, key }
}

export { s3 as s3Storage }
export default { uploadImage, uploadAsset, deleteImage, uploadPdf, fetchPdf, deleteFile, getDownloadUrl, getUploadUrl, imageUrlForKey }
