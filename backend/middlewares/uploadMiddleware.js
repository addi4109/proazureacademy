import multer from 'multer'
import { validateUploadedFile } from '../services/fileValidationService.js'
import { recordFileAudit } from '../services/fileAuditService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

const allowedImageMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
])

const allowedVideoMimeTypes = new Set([
  'video/mp4',
  'video/x-m4v',
  'video/quicktime',
  'video/webm',
  'video/ogg',
])

function normalizeError(error) {
  if (error?.code === 'LIMIT_FILE_SIZE') return new Error('File is too large.')
  if (error?.code === 'LIMIT_FILE_COUNT') return new Error('Too many files uploaded.')
  return error
}

function rejectionError(type) {
  const label = type === 'pdf' ? 'PDF' : type === 'video' ? 'video' : type === 'image' ? 'image' : 'file'
  const error = new Error(`Uploaded ${label} failed content validation.`)
  error.status = 400
  error.expose = true
  error.code = 'upload_scan_rejected'
  return error
}

function requestFiles(req) {
  if (req.files) return Object.values(req.files).flat()
  return req.file ? [req.file] : []
}

function actorForRequest(req) {
  return {
    uid: req.firebaseUser?.uid || '',
    email: req.firebaseUser?.email || req.admin?.email || '',
    adminEmail: req.admin?.email || '',
  }
}

function auditUpload(req, file, scan, outcome) {
  void recordSecurityEventForRequest(req, {
    category: 'upload',
    event: outcome === 'accepted' ? 'upload_accepted' : 'upload_rejected',
    outcome,
    reasonCode: scan.ok ? '' : 'scan_rejected',
  })

  return recordFileAudit({
    event: outcome === 'accepted' ? 'upload_accept' : 'upload_reject',
    requestId: req.requestId,
    actor: actorForRequest(req),
    detectedType: scan.detectedType,
    scanStatus: scan.scanStatus,
    findings: scan.findings,
    sha256: scan.sha256,
    publicId: scan.normalizedName,
    outcome,
  }).catch(() => null)
}

function expectedTypeFor(file, type) {
  if (type !== 'media') return type
  return String(file.mimetype || '').toLowerCase().startsWith('video/') ? 'video' : 'image'
}

function validateUploadedFiles(req, type) {
  const files = requestFiles(req)

  for (const file of files) {
    const scan = validateUploadedFile(
      file.buffer,
      file.originalname,
      file.mimetype,
      expectedTypeFor(file, type),
    )
    file.scan = scan
    auditUpload(req, file, scan, scan.ok ? 'accepted' : 'rejected')

    if (!scan.ok) throw rejectionError(type)
  }
}

function wrap(multerMiddleware, type) {
  return (req, res, next) => {
    multerMiddleware(req, res, (error) => {
      if (error) {
        void recordSecurityEventForRequest(req, {
          category: 'upload',
          event: 'upload_rejected',
          outcome: 'denied',
          reasonCode: String(error?.code || 'upload_error'),
        })
        return next(normalizeError(error))
      }

      try {
        validateUploadedFiles(req, type)
      } catch (validationError) {
        return next(validationError)
      }

      return next()
    })
  }
}

const imageStorage = multer.memoryStorage()
const imageFileFilter = (_req, file, callback) => {
  if (allowedImageMimeTypes.has(String(file.mimetype || '').toLowerCase())) {
    callback(null, true)
    return
  }
  callback(new Error('Only image files are allowed.'))
}

const imageSingle = multer({
  storage: imageStorage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: imageFileFilter,
}).single('photo')

const imageMany = multer({
  storage: imageStorage,
  limits: { fileSize: 8 * 1024 * 1024, files: 30 },
  fileFilter: imageFileFilter,
}).any()

const courseAssetFileFilter = (_req, file, callback) => {
  const mimetype = String(file.mimetype || '').toLowerCase()
  if (allowedImageMimeTypes.has(mimetype) || allowedVideoMimeTypes.has(mimetype)) {
    callback(null, true)
    return
  }
  callback(new Error('Only image and video files are allowed.'))
}

const courseAssetMany = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 30 },
  fileFilter: courseAssetFileFilter,
}).any()

const pdfSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (String(file.mimetype || '').toLowerCase() === 'application/pdf') {
      callback(null, true)
      return
    }
    callback(new Error('Only PDF files are allowed.'))
  },
}).single('file')

export const upload = {
  single: () => wrap(imageSingle, 'image'),
}

export const uploadMany = {
  any: () => wrap(imageMany, 'image'),
}

export const uploadCourseAssets = {
  any: () => wrap(courseAssetMany, 'media'),
}

export const uploadDocument = {
  single: () => wrap(pdfSingle, 'pdf'),
}
