import { fetchObjectFromS3 } from '../services/s3StorageService.js'
import { logServerError } from './redactedLogger.js'

async function fetchViaHttp(url) {
  if (!url) return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const arrayBuffer = await response.arrayBuffer()
    return Buffer.from(arrayBuffer)
  } catch {
    return null
  }
}

function s3KeyFromImageUrl(value) {
  const url = String(value || '').trim()
  if (!url) return ''
  const marker = '/api/images/'
  const index = url.indexOf(marker)
  if (index === -1) {
    if (url.startsWith('/api/images/')) return url.slice(marker.length)
    return ''
  }
  const rawKey = url.slice(index + marker.length).split(/[?#]/)[0]
  try {
    return decodeURIComponent(rawKey)
  } catch {
    return rawKey
  }
}

function isPdfKitImage(buffer) {
  if (!buffer || buffer.length < 4) return false
  const png = buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47
  const jpeg = buffer[0] === 0xff && buffer[1] === 0xd8
  return png || jpeg
}

async function toPngBuffer(buffer) {
  let sharp
  try {
    sharp = (await import('sharp')).default
  } catch (error) {
    logServerError('report_logo_convert_unavailable', error, null)
    return null
  }
  try {
    return await sharp(buffer, { failOn: 'none' }).png().toBuffer()
  } catch (error) {
    logServerError('report_logo_convert_failed', error, null)
    return null
  }
}

export async function loadInstituteLogoBuffer(profile) {
  if (!profile) return null

  const candidates = []
  const seenKeys = new Set()
  const addKey = (key) => {
    const value = String(key || '').trim()
    if (!value || seenKeys.has(value)) return
    seenKeys.add(value)
    candidates.push({ source: 's3', key: value })
  }

  const publicId = String(profile.publicId || '').trim()
  const logoUrl = String(profile.logoUrl || '').trim()

  if (publicId) addKey(publicId)
  const keyFromUrl = s3KeyFromImageUrl(logoUrl)
  if (keyFromUrl) addKey(keyFromUrl)
  if (/^https?:\/\//i.test(logoUrl)) {
    candidates.push({ source: 'url', url: logoUrl })
  } else if (logoUrl && !keyFromUrl) {
    addKey(logoUrl)
  }

  for (const candidate of candidates) {
    let buffer = null
    try {
      if (candidate.source === 's3') buffer = await fetchObjectFromS3(candidate.key)
      else buffer = await fetchViaHttp(candidate.url)
    } catch (error) {
      logServerError('report_logo_fetch_failed', error, null)
      buffer = null
    }
    if (!buffer || !buffer.length) continue

    const png = await toPngBuffer(buffer)
    if (png) return png
    if (isPdfKitImage(buffer)) return buffer
  }

  return null
}
