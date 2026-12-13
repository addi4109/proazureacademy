import crypto from 'node:crypto'
import path from 'node:path'
import { Readable } from 'node:stream'
import { ObjectId } from '../lib/objectId.js'
import { config } from '../config.js'
import { getAuthorizedInstitute } from './registrationApprovalController.js'
import { buildDocumentDownloadUrl, documentsModel, publicDocument } from '../models/documentModel.js'
import { deleteFile, fetchPdf, uploadPdf } from '../services/storageService.js'
import { validateUploadedFile } from '../services/fileValidationService.js'
import { recordFileAudit } from '../services/fileAuditService.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeInstituteId(value) {
  return normalizeText(value).replace(/[^a-zA-Z0-9_-]+/g, '_')
}

function safeFileName(value) {
  return path
    .basename(normalizeText(value).replace(/\\/g, '/'))
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
}

function actorForRequest(req) {
  return {
    uid: req.firebaseUser?.uid || '',
    email: req.firebaseUser?.email || req.admin?.email || '',
    adminEmail: req.admin?.email || '',
  }
}

export function documentServingMode() {
  return config.documentServingMode === 'direct' ? 'direct' : 'proxied'
}

const SECURITY_EVENT_BY_AUDIT_EVENT = {
  document_upload_rejected: 'document_upload',
  document_upload_accepted: 'document_upload',
  document_download_allowed: 'document_download',
  document_download_denied: 'document_download',
  document_download_failed: 'document_download',
  document_delete: 'document_delete',
}

function auditDocumentEvent(req, event, outcome, { document, scan, publicId } = {}) {
  void recordSecurityEventForRequest(req, {
    category: 'document',
    event: SECURITY_EVENT_BY_AUDIT_EVENT[event] || 'document_upload',
    outcome,
    targetType: 'document',
    targetId: publicId,
  })

  return recordFileAudit({
    event,
    requestId: req.requestId,
    actor: actorForRequest(req),
    detectedType: scan?.detectedType || document?.contentTypeDetected || '',
    scanStatus: scan?.scanStatus || document?.scanStatus || '',
    findings: scan?.findings || [],
    sha256: scan?.sha256 || document?.sha256 || '',
    objectPath: document?.objectPath || '',
    publicId,
    outcome,
  }).catch(() => null)
}

function isAdminRequester(req) {
  return Boolean(req.admin)
}

export async function canDownloadDocument(req, document) {
  if (!document) return false
  if (isAdminRequester(req)) return true

  try {
    const instituteId = normalizeText(await getAuthorizedInstitute(req))
    return Boolean(instituteId && instituteId === normalizeText(document.instituteId))
  } catch {
    return false
  }
}

export function downloadResponseHeaders(fileName) {
  const safeName = safeFileName(fileName) || 'document.pdf'
  const downloadName = /\.pdf$/i.test(safeName) ? safeName : `${safeName}.pdf`

  return {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${downloadName}"`,
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "sandbox; default-src 'none'",
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'private, no-store',
    'X-Document-Serving-Mode': documentServingMode(),
  }
}

function storedPdfBuffer(document) {
  const data = document?.data
  if (!data) throw new Error('Document is not available.')
  if (Buffer.isBuffer(data)) return data
  if (typeof data.toBuffer === 'function') return data.toBuffer()
  if (data.buffer) return Buffer.from(data.buffer)
  return Buffer.from(data)
}

async function findDocuments(instituteId) {
  const documents = await documentsModel.find({ instituteId }).sort({ createdAt: -1 }).toArray()
  return documents.map(publicDocument)
}

export async function listDocuments(req, res) {
  const instituteId = normalizeText(req.query?.instituteId)
  if (!instituteId) {
    return res.json({ documents: [] })
  }

  return res.json({ documents: await findDocuments(instituteId) })
}

export async function listMyDocuments(req, res) {
  const instituteId = await getAuthorizedInstitute(req)
  if (!instituteId) {
    return res.json({ documents: [] })
  }

  return res.json({ documents: await findDocuments(instituteId), instituteId })
}

export async function createDocument(req, res) {
  const instituteId = normalizeText(req.body?.instituteId)
  const instituteName = normalizeText(req.body?.instituteName)
  const title = normalizeText(req.body?.title)

  if (!instituteId || !title || !req.file) {
    await auditDocumentEvent(req, 'document_upload_rejected', 'rejected')
    return res.status(400).json({ error: 'Institute, title and PDF file are required.' })
  }

  const scan = req.file.scan || validateUploadedFile(
    req.file.buffer,
    req.file.originalname,
    req.file.mimetype,
    'pdf',
  )
  if (!scan.ok) {
    await auditDocumentEvent(req, 'document_upload_rejected', 'rejected', { scan })
    return res.status(400).json({ error: 'Uploaded PDF failed content validation.' })
  }

  const _id = new ObjectId()
  const fileName = safeFileName(req.file.originalname) || scan.normalizedName
  const objectPath = `institute-documents/${normalizeInstituteId(instituteId)}/${Date.now()}-${crypto
    .randomBytes(6)
    .toString('hex')}-${fileName}`
  const fileUrl = buildDocumentDownloadUrl(_id.toHexString())

  let storedObjectPath = objectPath
  let storageProvider = 's3'
  let visibility = 'private'

  const stored = await uploadPdf(req.file.buffer, objectPath)
  storageProvider = stored.storageProvider || 's3'
  visibility = stored.visibility || 'private'
  storedObjectPath = stored.key || stored.objectPath || storedObjectPath

  try {
    await documentsModel.insertOne({
      _id,
      instituteId,
      instituteName,
      title,
      fileName: normalizeText(req.file.originalname) || fileName,
      fileUrl,
      objectPath: storedObjectPath,
      sha256: scan.sha256,
      scanStatus: scan.scanStatus,
      contentTypeDetected: scan.detectedType,
      storageProvider,
      visibility,
      createdAt: new Date(),
    })
  } catch (error) {
    await auditDocumentEvent(req, 'document_upload_rejected', 'failed', {
      scan,
      document: { objectPath },
      publicId: _id.toHexString(),
    })
    throw error
  }

  const created = await documentsModel.findOne({ _id })
  await auditDocumentEvent(req, 'document_upload_accepted', 'accepted', {
    scan,
    document: created,
    publicId: _id.toHexString(),
  })
  return res.status(201).json({ document: publicDocument(created) })
}

export async function deleteDocument(req, res) {
  const id = normalizeText(req.params?.id)
  const document = ObjectId.isValid(id)
    ? await documentsModel.findOne({ _id: new ObjectId(id) })
    : null

  if (!document) {
    await auditDocumentEvent(req, 'document_delete', 'denied', { publicId: id })
    return res.status(404).json({ error: 'Document not found.' })
  }

  try {
    if (document.objectPath) {
      try {
        await deleteFile(document.objectPath)
      } catch {
        // Remote storage may be unavailable or already removed. The database
        // record is still deleted so admins are not blocked by storage errors.
      }
    }

    await documentsModel.deleteOne({ _id: document._id })
  } catch (error) {
    await auditDocumentEvent(req, 'document_delete', 'failed', {
      document,
      publicId: document._id.toString(),
    })
    throw error
  }

  await auditDocumentEvent(req, 'document_delete', 'deleted', {
    document,
    publicId: document._id.toString(),
  })
  return res.json({ ok: true })
}

export async function downloadDocument(req, res) {
  const id = normalizeText(req.params?.id)
  const document = ObjectId.isValid(id)
    ? await documentsModel.findOne({ _id: new ObjectId(id) })
    : null
  const allowed = await canDownloadDocument(req, document)

  if (!allowed) {
    await auditDocumentEvent(req, 'document_download_denied', 'denied', {
      document,
      publicId: id,
    })
    return res.status(document ? 403 : 404).json({ error: 'Document is not available.' })
  }

  try {
    let buffer
    if (document.objectPath) {
      try {
        buffer = await fetchPdf(document.objectPath)
      } catch {
        if (document.data) {
          buffer = storedPdfBuffer(document)
        } else {
          await auditDocumentEvent(req, 'document_download_failed', 'denied', {
            document,
            publicId: document._id.toString(),
          })
          return res.status(404).json({
            error:
              'Document is not available. Its file is stored in unavailable remote storage.',
          })
        }
      }
    } else {
      buffer = storedPdfBuffer(document)
    }

    const headers = downloadResponseHeaders(document.fileName)
    Object.entries(headers).forEach(([name, value]) => res.setHeader(name, value))

    await auditDocumentEvent(req, 'document_download_allowed', 'allowed', {
      document,
      publicId: document._id.toString(),
    })

    res.status(200)
    Readable.from([buffer]).pipe(res)
  } catch {
    await auditDocumentEvent(req, 'document_download_failed', 'denied', {
      document,
      publicId: document._id.toString(),
    })
    return res.status(502).json({ error: 'Document could not be retrieved.' })
  }
}
