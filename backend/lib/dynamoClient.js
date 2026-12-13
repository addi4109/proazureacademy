import { DynamoDBClient } from '@aws-sdk/client-dynamodb'
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb'

let cached = null

export function getAwsRegion() {
  return String(process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || 'ap-southeast-2').trim()
}

function toTableName(collection) {
  const raw = String(collection || '').trim()
  if (!raw) return ''
  return raw
    .replace(/[^a-zA-Z0-9]+(.)?/g, (_, char) => (char ? char.toUpperCase() : ''))
    .replace(/^./, (char) => char.toLowerCase())
}

export function getDynamoTablePrefix() {
  return String(process.env.DYNAMODB_TABLE_PREFIX || '').trim()
}

export function getDynamoTableName(collection) {
  const prefix = getDynamoTablePrefix()
  if (prefix) {
    const name = toTableName(collection)
    return name ? `${prefix}${name}` : prefix.replace(/-+$/, '')
  }
  return String(process.env.DYNAMODB_TABLE_NAME || 'ProAzureAcademy').trim()
}

export function getDynamoClient() {
  if (cached) return cached
  const region = getAwsRegion()
  const base = new DynamoDBClient({ region })
  cached = DynamoDBDocumentClient.from(base, {
    marshallOptions: { removeUndefinedValues: true, convertEmptyValues: false },
    unmarshallOptions: { wrapNumbers: false },
  })
  return cached
}

// Backward-compatible helper. The application now uses one shared DynamoDB table.
export function tableName(name) {
  return getDynamoTableName(name)
}

export function hasAwsCredentials() {
  if (process.env.USE_IN_MEMORY_DB === 'true') return false
  if (process.env.AWS_LAMBDA_FUNCTION_NAME) return true
  if (process.env.AWS_ACCESS_KEY_ID) {
    return Boolean(process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION)
  }
  if (process.env.USE_EC2_IAM_ROLE === 'false') return false
  return true
}

export function isDynamoConfigured() {
  const tableConfigured = Boolean(getDynamoTablePrefix() || getDynamoTableName())
  return tableConfigured && (process.env.AWS_REGION || process.env.USE_EC2_IAM_ROLE !== 'false')
}

const MEMORY_ITEMS = globalThis.__PROAZURE_MEMORY_ITEMS__ || (globalThis.__PROAZURE_MEMORY_ITEMS__ = [])

export function memoryItems() {
  return MEMORY_ITEMS
}