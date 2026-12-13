import {
  GetCommand, PutCommand, UpdateCommand, DeleteCommand, ScanCommand,
} from '@aws-sdk/lib-dynamodb'
import { getDynamoClient, getDynamoTableName, hasAwsCredentials, memoryItems } from '../../lib/dynamoClient.js'
import crypto from 'node:crypto'

const PROTECTED_KEYS = new Set(['_id', 'id', 'PK', 'SK', '_collection', 'collection', 'entityType'])

function isSameCollection(item, collection) {
  if (!item) return false
  if (item._collection != null) return String(item._collection) === String(collection)
  if (item.collection != null) return String(item.collection) === String(collection)
  if (item.entityType != null) return String(item.entityType) === String(collection)
  const pk = String(item.PK || '')
  return pk.startsWith(`${collection}#`)
}

function matchValue(actual, expected) {
  const a = actual == null ? actual : String(actual)
  const e = expected == null ? expected : String(expected)
  if (expected && typeof expected === 'object' && !Array.isArray(expected)) {
    if ('$in' in expected) return expected.$in.map((v) => String(v)).includes(String(actual))
    if ('$ne' in expected) return String(actual) !== String(expected.$ne)
  }
  return a === e
}

function matchFilter(item, filter) {
  if (!filter || Object.keys(filter).length === 0) return true
  for (const [key, expected] of Object.entries(filter)) {
    if (!matchValue(item?.[key], expected)) return false
  }
  return true
}

async function scanCollection(collection) {
  const table = getDynamoTableName(collection)
  if (!hasAwsCredentials()) {
    return memoryItems().filter((it) => isSameCollection(it, collection))
  }
  const client = getDynamoClient()
  const items = []
  let lastKey
  do {
    const result = await client.send(new ScanCommand({ TableName: table, ExclusiveStartKey: lastKey }))
    items.push(...(result.Items || []))
    lastKey = result.LastEvaluatedKey
  } while (lastKey)
  return items.filter((it) => isSameCollection(it, collection))
}

export function createDynamoRepository({ collection, pkField = 'id', skField = null, tableOverride } = {}) {
  const COLLECTION = collection || 'items'
  const TABLE = () => tableOverride || getDynamoTableName(COLLECTION)

  function keyOf(id, sortValue) {
    const key = { PK: `${COLLECTION}#${id}`, SK: skField && sortValue != null ? String(sortValue) : 'ITEM' }
    if (!skField) key.SK = 'ITEM'
    return key
  }

  return {
    table: TABLE(),
    async getById(id, sortValue) {
      const items = await scanCollection(COLLECTION)
      const key = keyOf(id, sortValue)
      return items.find((it) => it.PK === key.PK && it.SK === key.SK) || null
    },
    async create(entity) {
      const id = entity?.[pkField] || entity?._id || entity?.id || crypto.randomUUID()
      const item = {
        ...entity,
        ...keyOf(id, entity?.[skField]),
        _collection: COLLECTION,
        collection: COLLECTION,
        entityType: COLLECTION,
        createdAt: entity?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }
      if (item[pkField] == null) item[pkField] = id
      if (!hasAwsCredentials()) {
        if (memoryItems().some((it) => it.PK === item.PK && it.SK === item.SK)) {
          throw new Error(`Duplicate key for collection ${COLLECTION}`)
        }
        memoryItems().push(item)
        return item
      }
      const client = getDynamoClient()
      await client.send(new PutCommand({ TableName: TABLE(), Item: item, ConditionExpression: 'attribute_not_exists(PK)' }))
      return item
    },
    async update(id, patch, sortValue) {
      const key = keyOf(id, sortValue)
      const cleanPatch = { ...(patch || {}) }
      for (const protectedKey of PROTECTED_KEYS) delete cleanPatch[protectedKey]
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        const idx = store.findIndex((it) => it.PK === key.PK && it.SK === key.SK && isSameCollection(it, COLLECTION))
        if (idx < 0) return null
        store[idx] = { ...store[idx], ...cleanPatch, updatedAt: new Date().toISOString() }
        return store[idx]
      }
      const client = getDynamoClient()
      const expressions = []
      const values = { ':updatedAt': new Date().toISOString() }
      const names = {}
      let i = 0
      for (const [k, v] of Object.entries(cleanPatch)) {
        i++
        names[`#f${i}`] = k
        values[`:v${i}`] = v
        expressions.push(`#f${i} = :v${i}`)
      }
      expressions.push('#updatedAt = :updatedAt')
      names['#updatedAt'] = 'updatedAt'
      const result = await client.send(new UpdateCommand({
        TableName: TABLE(),
        Key: key,
        UpdateExpression: `SET ${expressions.join(', ')}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
        ReturnValues: 'ALL_NEW',
      }))
      return result.Attributes || null
    },
    async delete(id, sortValue) {
      const key = keyOf(id, sortValue)
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        const idx = store.findIndex((it) => it.PK === key.PK && it.SK === key.SK && isSameCollection(it, COLLECTION))
        if (idx >= 0) store.splice(idx, 1)
        return true
      }
      const client = getDynamoClient()
      await client.send(new DeleteCommand({ TableName: TABLE(), Key: key }))
      return true
    },
    async list(options = {}) {
      const limit = options.limit || 100
      let items = await scanCollection(COLLECTION)
      if (options.filter) items = items.filter((it) => matchFilter(it, options.filter))
      const cursor = options.cursor
      if (cursor && typeof cursor === 'string') {
        const index = items.findIndex((it) => it.PK === cursor)
        if (index >= 0) items = items.slice(index + 1)
      }
      const page = items.slice(0, limit)
      return { items: page, cursor: page.length ? page[page.length - 1].PK : null }
    },
  }
}

export default createDynamoRepository