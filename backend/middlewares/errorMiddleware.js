import multer from 'multer'
import { logStructured } from '../lib/redactedLogger.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

const UPLOAD_MESSAGES = new Set([
  'Only image files are allowed.',
  'Only image and video files are allowed.',
  'Only PDF files are allowed.',
  'File is too large.',
  'Too many files uploaded.',
])

function responseError(status, error) {
  if (error.code === 11000) return 'Conflicting record already exists.'
  if (status >= 500) return 'Server error.'
  if (error.expose === true) return String(error.message || 'Request could not be completed.')
  return 'Request could not be completed.'
}

function reasonCodeFor(status, error, isUploadError) {
  if (isUploadError) return 'upload_failed'
  if (error?.code === 11000) return 'duplicate_key'
  if (status >= 500) return 'server_error'
  return 'request_error'
}

export function errorMiddleware(error, req, res, next) {
  const message = String(error?.message || '')
  const statusCode = Number(error?.status)
  const isUploadError =
    error instanceof multer.MulterError ||
    error?.type === 'entity.parse.failed' ||
    UPLOAD_MESSAGES.has(message)
  const hasUsableStatus = Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 600
  const status = error?.code === 11000 ? 409 : hasUsableStatus ? statusCode : isUploadError ? 400 : 500

  const reasonCode = reasonCodeFor(status, error, isUploadError)

  logStructured('error', 'http_error', req, {
    status,
    name: error?.name,
    code: error?.code,
    reasonCode,
  })

  if (status >= 500 || isUploadError) {
    void recordSecurityEventForRequest(req, {
      category: 'error',
      event: 'request_failed',
      outcome: 'failed',
      reasonCode,
      status,
    })
  }

  return res.status(status).json({
    error: responseError(status, error),
    requestId: req.requestId,
  })
}
