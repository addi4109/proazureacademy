import { GetCommand, PutCommand, DeleteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { getDynamoClient, getDynamoTableName, hasAwsCredentials, memoryItems } from '../../lib/dynamoClient.js'
import crypto from 'node:crypto'

const COLLECTION = 'users'

function isUser(item) {
  if (!item) return false
  if (item._collection != null) return String(item._collection) === COLLECTION
  if (item.collection != null) return String(item.collection) === COLLECTION
  if (item.entityType != null) return String(item.entityType) === COLLECTION
  return String(item.PK || '').startsWith('USER#')
}

async function scanUsers() {
  const table = getDynamoTableName(COLLECTION)
  if (!hasAwsCredentials()) {
    return memoryItems().filter(isUser)
  }
  const client = getDynamoClient()
  const items = []
  let lastKey
  do {
    const result = await client.send(new ScanCommand({ TableName: table, ExclusiveStartKey: lastKey }))
    items.push(...(result.Items || []))
    lastKey = result.LastEvaluatedKey
  } while (lastKey)
  return items.filter(isUser)
}

function normalizeUser(user) {
  const id = user?.id || user?.uid || user?._id || crypto.randomUUID()
  const email = String(user?.email || '').trim()
  const item = {
    ...user,
    PK: `USER#${id}`,
    SK: 'PROFILE',
    _collection: COLLECTION,
    collection: COLLECTION,
    entityType: COLLECTION,
    id,
    _id: id,
    uid: user?.uid || id,
    email,
    createdAt: user?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  return item
}

export const userRepositoryDynamo = {
  async getById(userId) {
    const items = await scanUsers()
    return items.find((it) =>
      it.PK === `USER#${userId}` ||
      String(it._id) === String(userId) ||
      String(it.id) === String(userId) ||
      String(it.uid) === String(userId),
    ) || null
  },
  async getByEmail(email) {
    const normalized = String(email || '').trim().toLowerCase()
    const items = await scanUsers()
    return items.find((it) => String(it.email || '').trim().toLowerCase() === normalized) || null
  },
  async create(user) {
    const item = normalizeUser(user)
    if (!hasAwsCredentials()) {
      if (memoryItems().some((it) => it.PK === item.PK && it.SK === item.SK)) {
        throw new Error('User already exists')
      }
      memoryItems().push(item)
      return item
    }
    const client = getDynamoClient()
    const table = getDynamoTableName(COLLECTION)
    await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' }))
    return item
  },
  async update(userId, patch) {
    const existing = await this.getById(userId)
    if (!existing) return null
    const cleanPatch = { ...(patch || {}) }
    for (const key of ['_id', 'id', 'PK', 'SK', '_collection', 'collection', 'entityType']) delete cleanPatch[key]
    const updated = {
      ...existing,
      ...cleanPatch,
      PK: existing.PK,
      SK: existing.SK,
      _collection: COLLECTION,
      collection: COLLECTION,
      entityType: COLLECTION,
      updatedAt: new Date().toISOString(),
    }
    if (!hasAwsCredentials()) {
      const store = memoryItems()
      const idx = store.findIndex((it) => it.PK === existing.PK && it.SK === existing.SK)
      if (idx >= 0) store[idx] = updated
      return updated
    }
    const client = getDynamoClient()
    const table = getDynamoTableName(COLLECTION)
    await client.send(new PutCommand({ TableName: table, Item: updated }))
    return updated
  },
  async delete(userId) {
    const existing = await this.getById(userId)
    if (!existing) return false
    if (!hasAwsCredentials()) {
      const store = memoryItems()
      const idx = store.findIndex((it) => it.PK === existing.PK && it.SK === existing.SK)
      if (idx >= 0) store.splice(idx, 1)
      return true
    }
    const client = getDynamoClient()
    const table = getDynamoTableName(COLLECTION)
    await client.send(new DeleteCommand({ TableName: table, Key: { PK: existing.PK, SK: existing.SK } }))
    return true
  },
  async listByRole(role, instituteId) {
    const normalizedInstitute = instituteId || 'GLOBAL'
    const items = await scanUsers()
    return items.filter((it) => {
      const itemInstitute = it.instituteId || 'GLOBAL'
      return String(it.role) === String(role) && String(itemInstitute) === String(normalizedInstitute)
    })
  },
}

export default userRepositoryDynamo