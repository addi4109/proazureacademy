import { database } from '../database.js'

export const documentsModel = database.collection('documents')

export function buildDocumentDownloadUrl(id) {
  return `/api/documents/${encodeURIComponent(String(id || ''))}/download`
}

export function publicDocument(document) {
  const id = String(document._id || '')
  return {
    id,
    instituteId: String(document.instituteId || ''),
    instituteName: String(document.instituteName || ''),
    title: String(document.title || ''),
    fileName: String(document.fileName || ''),
    fileUrl: buildDocumentDownloadUrl(id),
    createdAt: document.createdAt ? new Date(document.createdAt).toISOString() : '',
    sha256: String(document.sha256 || ''),
    scanStatus: String(document.scanStatus || ''),
    contentTypeDetected: String(document.contentTypeDetected || ''),
    storageProvider: String(document.storageProvider || ''),
    visibility: String(document.visibility || ''),
  }
}
