import * as s3 from './s3StorageService.js'

export function getStorageProvider() {
  return 's3'
}

export async function uploadImage(buffer, publicId) {
  const key = s3.buildObjectKey({ category: 'images', ownerId: publicId, originalName: `${publicId}.png` })
  return s3.uploadBufferToS3({ key, buffer, contentType: 'image/png' })
}

export async function uploadAsset(buffer, publicId, resourceType = 'image') {
  const key = s3.buildObjectKey({ category: 'assets', ownerId: publicId, originalName: String(publicId || 'asset') })
  return s3.uploadBufferToS3({ key, buffer, contentType: resourceType === 'video' ? 'video/mp4' : 'image/png' })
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
export default { uploadImage, uploadAsset, deleteImage, uploadPdf, fetchPdf, deleteFile, getDownloadUrl, getUploadUrl }
