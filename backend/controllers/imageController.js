import { fetchObjectFromS3, headObjectFromS3 } from '../services/s3StorageService.js'

const CONTENT_TYPE_BY_EXT = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  pdf: 'application/pdf',
}

function inferContentType(key, headContentType) {
  if (headContentType && headContentType !== 'application/octet-stream') {
    return headContentType
  }
  const ext = String(key || '').split('.').pop().toLowerCase()
  return CONTENT_TYPE_BY_EXT[ext] || 'application/octet-stream'
}

export async function serveImage(req, res) {
  const rawKey = req.params?.[0] || req.path.replace(/^\/+/, '')
  let key = ''
  try {
    key = decodeURIComponent(rawKey)
  } catch {
    key = rawKey
  }

  if (!key) {
    return res.status(400).end()
  }

  try {
    let contentType = ''
    try {
      const head = await headObjectFromS3(key)
      contentType = head?.ContentType || ''
    } catch {
      // Fall back to extension-based content type below.
    }

    const buffer = await fetchObjectFromS3(key)
    res.setHeader('Content-Type', inferContentType(key, contentType))
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    return res.status(200).send(buffer)
  } catch {
    return res.status(404).end()
  }
}