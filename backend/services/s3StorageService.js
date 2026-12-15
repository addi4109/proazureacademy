import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { config } from '../config.js'
import { fromInstanceMetadataSource } from '@smithy/credential-provider-imds'
import crypto from 'node:crypto'

let cachedClient = null
let cachedCredentials = null

async function instanceMetadataCredentials() {
  const now = Date.now()
  if (
    cachedCredentials &&
    cachedCredentials.expiration &&
    cachedCredentials.expiration.getTime() - now > 60_000
  ) {
    return cachedCredentials
  }

  const rawProvider = fromInstanceMetadataSource({ logger: console })
  try {
    const fresh = await rawProvider()
    cachedCredentials = fresh
    return fresh
  } catch (error) {
    if (cachedCredentials) return cachedCredentials
    throw error
  }
}

function s3Client() {
  if (cachedClient) return cachedClient

  const clientConfig = { region: process.env.AWS_REGION || 'ap-southeast-2' }
  const useEc2Role =
    String(process.env.USE_EC2_IAM_ROLE || '').toLowerCase() === 'true' ||
    (!process.env.AWS_ACCESS_KEY_ID &&
      !process.env.AWS_SECRET_ACCESS_KEY &&
      !process.env.AWS_PROFILE)

  if (useEc2Role) {
    clientConfig.credentials = instanceMetadataCredentials
  }

  cachedClient = new S3Client(clientConfig)
  return cachedClient
}

function bucket() {
  return process.env.S3_BUCKET || process.env.S3_BUCKET_PROD || ''
}

function devBucket() {
  return process.env.S3_BUCKET_DEV || bucket()
}

function activeBucket() {
  return process.env.NODE_ENV === 'production' ? bucket() : devBucket()
}

function safeKeyPart(value) {
  return String(value || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120)
}

export function buildObjectKey({ category, ownerId, originalName }) {
  const ext = String(originalName || '').split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin'
  const uuid = crypto.randomUUID()
  const cat = safeKeyPart(category || 'misc')
  const owner = safeKeyPart(ownerId || 'anonymous')
  return `${cat}/${owner}/${uuid}.${ext}`
}

export async function uploadBufferToS3({ key, buffer, contentType }) {
  const client = s3Client()
  const targetBucket = activeBucket()
  await client.send(new PutObjectCommand({
    Bucket: targetBucket,
    Key: key,
    Body: buffer,
    ContentType: contentType || 'application/octet-stream',
    ServerSideEncryption: 'AES256',
  }))
  return { storageProvider: 's3', bucket: targetBucket, key, visibility: 'private' }
}

export async function getObjectFromS3(key) {
  const client = s3Client()
  return client.send(new GetObjectCommand({ Bucket: activeBucket(), Key: key }))
}

export async function fetchObjectFromS3(key) {
  const client = s3Client()
  const response = await client.send(new GetObjectCommand({ Bucket: activeBucket(), Key: key }))
  const chunks = []
  for await (const chunk of response.Body) chunks.push(chunk)
  return Buffer.concat(chunks)
}

export async function deleteObjectFromS3(key) {
  const client = s3Client()
  await client.send(new DeleteObjectCommand({ Bucket: activeBucket(), Key: key }))
}

export async function headObjectFromS3(key) {
  const client = s3Client()
  return client.send(new HeadObjectCommand({ Bucket: activeBucket(), Key: key }))
}

export async function getPresignedUploadUrl({ key, contentType, expiresIn = 900 }) {
  const client = s3Client()
  const command = new PutObjectCommand({ Bucket: activeBucket(), Key: key, ContentType: contentType })
  return getSignedUrl(client, command, { expiresIn })
}

export async function getPresignedDownloadUrl({ key, expiresIn = 900, downloadName }) {
  const client = s3Client()
  const params = { Bucket: activeBucket(), Key: key }
  if (downloadName) params.ResponseContentDisposition = `attachment; filename="${safeKeyPart(downloadName)}"`
  const command = new GetObjectCommand(params)
  return getSignedUrl(client, command, { expiresIn })
}

export function isS3Configured() {
  return Boolean(activeBucket())
}
