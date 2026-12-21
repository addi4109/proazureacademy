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

function imageType(buffer) {
  if (!buffer || buffer.length < 4) return ''
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'png'
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'jpeg'
  return ''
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
  const publicId = String(profile.publicId || '').trim()
  const logoUrl = String(profile.logoUrl || '').trim()

  if (publicId) candidates.push({ source: 's3', key: publicId })
  if (logoUrl.startsWith('/api/images/')) {
    candidates.push({ source: 's3', key: logoUrl.slice('/api/images/'.length) })
  } else if (/^https?:\/\//i.test(logoUrl)) {
    candidates.push({ source: 'url', url: logoUrl })
  } else if (logoUrl) {
    candidates.push({ source: 's3', key: logoUrl })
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

    if (imageType(buffer)) return buffer
    const png = await toPngBuffer(buffer)
    if (png) return png
  }

  return null
}
