import { getObjectFromS3 } from '../services/s3StorageService.js'
import { logServerError } from '../lib/redactedLogger.js'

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
    res.setHeader('Cache-Control', 'no-store')
    return res.status(400).end()
  }

  try {
    const response = await getObjectFromS3(key)
    const contentType = inferContentType(key, response?.ContentType)
    res.setHeader('Content-Type', contentType)
    res.setHeader('Cache-Control', 'public, max-age=3600')
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    if (response?.ContentLength) res.setHeader('Content-Length', String(response.ContentLength))
    if (response?.ETag) res.setHeader('ETag', response.ETag)
    if (response?.LastModified) res.setHeader('Last-Modified', new Date(response.LastModified).toUTCString())

    const body = response?.Body
    if (!body) {
      res.setHeader('Cache-Control', 'no-store')
      return res.status(404).end()
    }

    body.on('error', () => {
      if (!res.headersSent) {
        res.setHeader('Cache-Control', 'no-store')
        res.status(404).end()
      } else {
        res.end()
      }
    })
    return body.pipe(res)
  } catch (error) {
    logServerError('image_serve_failed', error, null)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(404).end()
  }
}
