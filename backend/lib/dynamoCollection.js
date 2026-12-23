import { GetCommand, PutCommand, DeleteCommand, ScanCommand } from '@aws-sdk/lib-dynamodb'
import { getDynamoClient, getDynamoTableName, hasAwsCredentials, memoryItems } from './dynamoClient.js'
import { ObjectId } from './objectId.js'
import crypto from 'node:crypto'

const PROTECTED_KEYS = new Set(['_id', 'id', 'PK', 'SK', '_collection', 'collection', 'entityType'])

function toPlain(value) {
  if (value instanceof ObjectId) return value.toString()
  if (value && typeof value === 'object' && value._bsontype === 'ObjectId') return String(value)
  if (value instanceof Date) return value.toISOString()
  return value
}

function isSameCollection(item, name) {
  if (!item) return false
  if (item._collection != null) return String(item._collection) === String(name)
  if (item.collection != null) return String(item.collection) === String(name)
  if (item.entityType != null) return String(item.entityType) === String(name)
  const pk = String(item.PK || '')
  return pk === `${name}#${item._id}` || pk.startsWith(`${name}#`)
}

// Short in-process cache for full-collection reads (DynamoDB scans). It is
// cleared on every write from this layer, so data never stays stale longer
// than DB_SCAN_CACHE_TTL_MS after a local change.
const SCAN_CACHE_TTL_MS = (() => {
  const raw = Number(process.env.DB_SCAN_CACHE_TTL_MS)
  return Number.isFinite(raw) && raw >= 0 ? raw : 5000
})()

const scanCache = new Map()

function scanCacheKey(name) {
  return `${getDynamoTableName(name)}|${name}`
}

function invalidateCollectionCache(name) {
  scanCache.delete(scanCacheKey(name))
}

// Returns the document id when the filter is an exact `_id` match, so reads can
// use a single key lookup (GetItem) instead of scanning the whole collection.
function scalarIdFromFilter(filter) {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return null
  if (!('_id' in filter)) return null
  const raw = toPlain(filter._id)
  if (typeof raw === 'string' && raw) return raw
  if (typeof raw === 'number') return String(raw)
  return null
}

async function getItemByKey(name, id) {
  if (!hasAwsCredentials()) {
    return (
      memoryItems().find(
        (it) => it.PK === `${name}#${id}` && it.SK === 'ITEM' && isSameCollection(it, name),
      ) || null
    )
  }
  const client = getDynamoClient()
  const table = getDynamoTableName(name)
  const result = await client.send(
    new GetCommand({ TableName: table, Key: { PK: `${name}#${id}`, SK: 'ITEM' } }),
  )
  const item = result.Item
  if (!item || !isSameCollection(item, name)) return null
  return item
}

async function findFirst(collectionName, filter) {
  const id = scalarIdFromFilter(filter)
  if (id) {
    const item = await getItemByKey(collectionName, id)
    if (!item) return null
    return matchFilter(item, filter) ? item : null
  }
  const items = await scanAll(collectionName)
  return items.find((it) => matchFilter(it, filter)) || null
}

function normalizeValue(value) {
  if (value instanceof ObjectId) return value.toString()
  if (value && typeof value === 'object' && value._bsontype === 'ObjectId') return String(value)
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(normalizeValue)
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out = {}
    for (const [k, v] of Object.entries(value)) {
      out[k] = normalizeValue(v)
    }
    return out
  }
  return value
}

function normalizeDoc(doc, name) {
  const out = normalizeValue({ ...doc })
  if (out._id == null) out._id = crypto.randomBytes(12).toString('hex')
  else out._id = String(out._id)
  if (out.id == null) out.id = out._id
  if (out.PK == null) out.PK = `${name || 'item'}#${out._id}`
  else out.PK = String(out.PK)
  if (out.SK == null) out.SK = 'ITEM'
  else out.SK = String(out.SK)
  out._collection = String(name || 'item')
  out.collection = String(name || 'item')
  out.entityType = String(name || 'item')
  return out
}

function matchValue(actual, expected) {
  const a = toPlain(actual)
  const e = toPlain(expected)
  if (expected && typeof expected === 'object' && !Array.isArray(expected) && !(expected instanceof ObjectId)) {
    if ('$in' in expected) return expected.$in.map(toPlain).includes(a)
    if ('$nin' in expected) return !expected.$nin.map(toPlain).includes(a)
    if ('$ne' in expected) return a !== toPlain(expected.$ne)
    if ('$gt' in expected) return a > toPlain(expected.$gt)
    if ('$gte' in expected) return a >= toPlain(expected.$gte)
    if ('$lt' in expected) return a < toPlain(expected.$lt)
    if ('$lte' in expected) return a <= toPlain(expected.$lte)
    if ('$exists' in expected) return expected.$exists ? a !== undefined && a !== null : a === undefined || a === null
    if ('$regex' in expected) {
      try {
        const re = new RegExp(expected.$regex, expected.$options || '')
        return re.test(String(a ?? ''))
      } catch {
        return false
      }
    }
  }
  return a === e
}

function matchFilter(item, filter) {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return true
  if (Object.keys(filter).length === 0) return true

  // Top-level keys are ANDed (MongoDB implicit AND). $or and $and are
  // operators that may appear alongside other keys.
  const conditions = []
  for (const [key, expected] of Object.entries(filter)) {
    if (key === '$or') {
      conditions.push({ type: 'or', value: expected })
    } else if (key === '$and') {
      conditions.push({ type: 'and', value: expected })
    } else {
      conditions.push({ type: 'field', key, value: expected })
    }
  }

  return conditions.every((cond) => {
    if (cond.type === 'or') {
      return Array.isArray(cond.value) && cond.value.some((f) => matchFilter(item, f))
    }
    if (cond.type === 'and') {
      return Array.isArray(cond.value) && cond.value.every((f) => matchFilter(item, f))
    }
    return matchValue(item?.[cond.key], cond.value)
  })
}

function sanitizeUpdate(update) {
  if (!update || typeof update !== 'object') return update
  const hasOperators = ['$set', '$unset', '$inc', '$push', '$pull', '$addToSet', '$setOnInsert'].some((k) => k in update)
  if (hasOperators) {
    const out = { ...update }
    for (const op of ['$set', '$unset', '$inc', '$push', '$pull', '$addToSet', '$setOnInsert']) {
      if (out[op] && typeof out[op] === 'object') {
        const next = { ...out[op] }
        for (const key of PROTECTED_KEYS) delete next[key]
        out[op] = next
      }
    }
    return out
  }
  const out = { ...update }
  for (const key of PROTECTED_KEYS) delete out[key]
  return out
}

function setNestedPath(root, path, value) {
  const parts = String(path).split('.')
  let cur = root
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]
    if (!cur[key] || typeof cur[key] !== 'object' || Array.isArray(cur[key])) {
      cur[key] = {}
    }
    cur = cur[key]
  }
  cur[parts[parts.length - 1]] = value
}

function deleteNestedPath(root, path) {
  const parts = String(path).split('.')
  let cur = root
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i]
    if (!cur[key] || typeof cur[key] !== 'object') return
    cur = cur[key]
  }
  delete cur[parts[parts.length - 1]]
}

function getNestedPath(root, path) {
  const parts = String(path).split('.')
  let cur = root
  for (const key of parts) {
    if (!cur || typeof cur !== 'object') return undefined
    cur = cur[key]
  }
  return cur
}

function applyUpdate(doc, update, options = {}) {
  const out = { ...doc }
  const safeUpdate = sanitizeUpdate(update)
  const isInsert = Boolean(options?.isInsert)
  if (safeUpdate && typeof safeUpdate === 'object' && ('$set' in safeUpdate || '$unset' in safeUpdate || '$inc' in safeUpdate || '$push' in safeUpdate || '$pull' in safeUpdate || '$addToSet' in safeUpdate || '$setOnInsert' in safeUpdate)) {
    if (safeUpdate.$set) {
      for (const [k, v] of Object.entries(safeUpdate.$set)) {
        setNestedPath(out, k, toPlain(v))
      }
    }
    if (safeUpdate.$unset) {
      for (const k of Object.keys(safeUpdate.$unset)) {
        deleteNestedPath(out, k)
      }
    }
    if (safeUpdate.$inc) {
      for (const [k, v] of Object.entries(safeUpdate.$inc)) {
        const current = getNestedPath(out, k)
        setNestedPath(out, k, (Number(current) || 0) + v)
      }
    }
    if (safeUpdate.$push) {
      for (const [k, v] of Object.entries(safeUpdate.$push)) {
        const current = getNestedPath(out, k)
        const arr = Array.isArray(current) ? current : []
        arr.push(toPlain(v))
        setNestedPath(out, k, arr)
      }
    }
    if (safeUpdate.$pull) {
      for (const [k, v] of Object.entries(safeUpdate.$pull)) {
        const current = getNestedPath(out, k)
        if (Array.isArray(current)) {
          setNestedPath(out, k, current.filter((x) => x !== toPlain(v)))
        }
      }
    }
    if (safeUpdate.$addToSet) {
      for (const [k, v] of Object.entries(safeUpdate.$addToSet)) {
        const current = getNestedPath(out, k)
        const arr = Array.isArray(current) ? current : []
        const pv = toPlain(v)
        if (!arr.includes(pv)) arr.push(pv)
        setNestedPath(out, k, arr)
      }
    }
    if (isInsert && safeUpdate.$setOnInsert) {
      for (const [k, v] of Object.entries(safeUpdate.$setOnInsert)) {
        setNestedPath(out, k, toPlain(v))
      }
    }
  } else if (safeUpdate && typeof safeUpdate === 'object') {
    Object.assign(out, safeUpdate)
  }
  out.updatedAt = new Date().toISOString()
  return out
}

async function scanAll(name) {
  const table = getDynamoTableName(name)
  if (!hasAwsCredentials()) {
    return memoryItems().filter((it) => isSameCollection(it, name))
  }
  const cacheKey = scanCacheKey(name)
  if (SCAN_CACHE_TTL_MS > 0) {
    const cached = scanCache.get(cacheKey)
    if (cached && Date.now() - cached.at < SCAN_CACHE_TTL_MS) return cached.items
  }
  const client = getDynamoClient()
  const items = []
  let lastKey
  do {
    const result = await client.send(new ScanCommand({ TableName: table, ExclusiveStartKey: lastKey }))
    items.push(...(result.Items || []))
    lastKey = result.LastEvaluatedKey
  } while (lastKey)
  const filtered = items.filter((it) => isSameCollection(it, name))
  if (SCAN_CACHE_TTL_MS > 0) scanCache.set(cacheKey, { items: filtered, at: Date.now() })
  return filtered
}

function createCursor(loader, state = {}) {
  const cursor = {
    _state: { ...state },
    sort(spec) { cursor._state.sort = spec; return cursor },
    limit(n) { cursor._state.limit = n; return cursor },
    skip(n) { cursor._state.skip = n; return cursor },
    project(spec) { cursor._state.project = spec; return cursor },
    async toArray() {
      let items = await loader()
      const st = cursor._state
      if (st.filter) items = items.filter((it) => matchFilter(it, st.filter))
      if (st.sort) {
        const entries = Object.entries(st.sort)
        items.sort((a, b) => {
          for (const [k, dir] of entries) {
            const av = a?.[k], bv = b?.[k]
            if (av < bv) return dir >= 0 ? -1 : 1
            if (av > bv) return dir >= 0 ? 1 : -1
          }
          return 0
        })
      }
      if (st.skip) items = items.slice(st.skip)
      if (st.limit != null) items = items.slice(0, st.limit)
      if (st.project) {
        const keys = Object.keys(st.project).filter((k) => st.project[k])
        if (keys.length) items = items.map((item) => Object.fromEntries(keys.map((k) => [k, item?.[k]])))
      }
      return items
    },
    then(resolve, reject) {
      return cursor.toArray().then(resolve, reject)
    },
  }
  return cursor
}

export function createDynamoCollection(name) {
  const collectionName = name || 'item'
  const coll = {
    find(filter = {}) {
      const loader = async () => {
        const items = await scanAll(collectionName)
        return items.filter((it) => matchFilter(it, filter))
      }
      const cursor = createCursor(loader, { filter: null })
      cursor.toArray = async () => {
        let items = await loader()
        const st = cursor._state
        if (st.sort) {
          const entries = Object.entries(st.sort)
          items.sort((a, b) => {
            for (const [k, dir] of entries) {
              const av = a?.[k], bv = b?.[k]
              if (av < bv) return dir >= 0 ? -1 : 1
              if (av > bv) return dir >= 0 ? 1 : -1
            }
            return 0
          })
        }
        if (st.skip) items = items.slice(st.skip)
        if (st.limit != null) items = items.slice(0, st.limit)
        if (st.project) {
          const keys = Object.keys(st.project).filter((k) => st.project[k])
          if (keys.length) items = items.map((item) => Object.fromEntries(keys.map((k) => [k, item?.[k]])))
        }
        return items
      }
      cursor.then = (resolve, reject) => cursor.toArray().then(resolve, reject)
      return cursor
    },
    async findOne(filter = {}) {
      return findFirst(collectionName, filter)
    },
    async insertOne(doc) {
      const item = normalizeDoc(doc, collectionName)
      if (!hasAwsCredentials()) {
        if (memoryItems().some((it) => it.PK === item.PK && it.SK === item.SK)) {
          throw new Error(`Duplicate key for collection ${collectionName}`)
        }
        memoryItems().push(item)
        invalidateCollectionCache(collectionName)
        return { insertedId: item._id, acknowledged: true }
      }
      const client = getDynamoClient()
      const table = getDynamoTableName(collectionName)
      await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' }))
      invalidateCollectionCache(collectionName)
      return { insertedId: item._id, acknowledged: true }
    },
    async insertMany(docs) {
      const ids = []
      for (const d of docs || []) {
        const item = normalizeDoc(d, collectionName)
        if (!hasAwsCredentials()) {
          if (!memoryItems().some((it) => it.PK === item.PK && it.SK === item.SK)) {
            memoryItems().push(item)
          }
          ids.push(item._id)
          continue
        }
        const client = getDynamoClient()
        const table = getDynamoTableName(collectionName)
        await client.send(new PutCommand({ TableName: table, Item: item, ConditionExpression: 'attribute_not_exists(PK)' }))
        ids.push(item._id)
      }
      invalidateCollectionCache(collectionName)
      return { insertedIds: ids, acknowledged: true }
    },
    async updateOne(filter, update, options = {}) {
      const target = await findFirst(collectionName, filter)
      if (target) {
        const updated = applyUpdate(target, update, { isInsert: false })
        const normalized = normalizeDoc(updated, collectionName)
        normalized.PK = target.PK
        normalized.SK = target.SK
        normalized._id = target._id
        normalized.id = target.id
        if (!hasAwsCredentials()) {
          const store = memoryItems()
          const idx = store.findIndex((it) => it.PK === target.PK && it.SK === target.SK)
          if (idx >= 0) store[idx] = normalized
          invalidateCollectionCache(collectionName)
          return { matchedCount: 1, modifiedCount: 1, acknowledged: true }
        }
        const client = getDynamoClient()
        const table = getDynamoTableName(collectionName)
        await client.send(new PutCommand({ TableName: table, Item: normalized }))
        invalidateCollectionCache(collectionName)
        return { matchedCount: 1, modifiedCount: 1, acknowledged: true }
      }

      if (!options?.upsert) {
        return { matchedCount: 0, modifiedCount: 0, acknowledged: true }
      }

      // Upsert: build a new document from the (equality) filter plus the update.
      const base = {}
      if (filter && typeof filter === 'object' && !Array.isArray(filter)) {
        for (const [key, value] of Object.entries(filter)) {
          if (key === '$or' || key === '$and') continue
          if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date) && !(value instanceof ObjectId) && (value._bsontype !== 'ObjectId')) {
            if ('$in' in value || '$nin' in value || '$ne' in value || '$gt' in value || '$gte' in value || '$lt' in value || '$lte' in value || '$exists' in value || '$regex' in value) {
              continue
            }
          }
          if (PROTECTED_KEYS.has(key) && key !== '_id') continue
          base[key] = toPlain(value)
        }
      }

      const safeUpdate = sanitizeUpdate(update)
      const hasOps = safeUpdate && typeof safeUpdate === 'object' && ('$set' in safeUpdate || '$unset' in safeUpdate || '$inc' in safeUpdate || '$push' in safeUpdate || '$pull' in safeUpdate || '$addToSet' in safeUpdate || '$setOnInsert' in safeUpdate)
      const insertedBase = { ...base }
      if (hasOps) {
        const updated = applyUpdate(insertedBase, update, { isInsert: true })
        Object.assign(insertedBase, updated)
      } else if (safeUpdate && typeof safeUpdate === 'object') {
        Object.assign(insertedBase, safeUpdate)
      }

      const normalized = normalizeDoc(insertedBase, collectionName)
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        store.push(normalized)
        invalidateCollectionCache(collectionName)
        return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: normalized._id, acknowledged: true }
      }
      const client = getDynamoClient()
      const table = getDynamoTableName(collectionName)
      await client.send(new PutCommand({ TableName: table, Item: normalized }))
      invalidateCollectionCache(collectionName)
      return { matchedCount: 0, modifiedCount: 0, upsertedCount: 1, upsertedId: normalized._id, acknowledged: true }
    },
    async updateMany(filter, update) {
      const items = await scanAll(collectionName)
      const targets = items.filter((it) => matchFilter(it, filter))
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        for (const t of targets) {
          const updated = applyUpdate(t, update)
          const normalized = normalizeDoc(updated, collectionName)
          normalized.PK = t.PK
          normalized.SK = t.SK
          normalized._id = t._id
          normalized.id = t.id
          const idx = store.findIndex((it) => it.PK === t.PK && it.SK === t.SK)
          if (idx >= 0) store[idx] = normalized
        }
        invalidateCollectionCache(collectionName)
        return { matchedCount: targets.length, modifiedCount: targets.length, acknowledged: true }
      }
      const client = getDynamoClient()
      const table = getDynamoTableName(collectionName)
      for (const t of targets) {
        const updated = applyUpdate(t, update)
        const normalized = normalizeDoc(updated, collectionName)
        normalized.PK = t.PK
        normalized.SK = t.SK
        normalized._id = t._id
        normalized.id = t.id
        await client.send(new PutCommand({ TableName: table, Item: normalized }))
      }
      invalidateCollectionCache(collectionName)
      return { matchedCount: targets.length, modifiedCount: targets.length, acknowledged: true }
    },
    async deleteOne(filter) {
      const target = await findFirst(collectionName, filter)
      if (!target) {
        return { deletedCount: 0, acknowledged: true }
      }
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        const idx = store.findIndex((it) => it.PK === target.PK && it.SK === target.SK)
        if (idx >= 0) store.splice(idx, 1)
        invalidateCollectionCache(collectionName)
        return { deletedCount: 1, acknowledged: true }
      }
      const client = getDynamoClient()
      const table = getDynamoTableName(collectionName)
      await client.send(new DeleteCommand({ TableName: table, Key: { PK: target.PK, SK: target.SK } }))
      invalidateCollectionCache(collectionName)
      return { deletedCount: 1, acknowledged: true }
    },
    async deleteMany(filter) {
      const items = await scanAll(collectionName)
      const targets = items.filter((it) => matchFilter(it, filter))
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        for (const t of targets) {
          const idx = store.findIndex((it) => it.PK === t.PK && it.SK === t.SK)
          if (idx >= 0) store.splice(idx, 1)
        }
        invalidateCollectionCache(collectionName)
        return { deletedCount: targets.length, acknowledged: true }
      }
      const client = getDynamoClient()
      const table = getDynamoTableName(collectionName)
      for (const t of targets) {
        try {
          await client.send(new DeleteCommand({ TableName: table, Key: { PK: t.PK, SK: t.SK } }))
        } catch {
          // Ignore individual delete errors.
        }
      }
      invalidateCollectionCache(collectionName)
      return { deletedCount: targets.length, acknowledged: true }
    },
    async countDocuments(filter = {}) {
      const items = await scanAll(collectionName)
      return items.filter((it) => matchFilter(it, filter)).length
    },
    async findOneAndUpdate(filter, update, options = {}) {
      const target = await findFirst(collectionName, filter)
      if (target) {
        const updated = applyUpdate(target, update, { isInsert: false })
        const normalized = normalizeDoc(updated, collectionName)
        normalized.PK = target.PK
        normalized.SK = target.SK
        normalized._id = target._id
        normalized.id = target.id
        if (!hasAwsCredentials()) {
          const store = memoryItems()
          const idx = store.findIndex((it) => it.PK === target.PK && it.SK === target.SK)
          if (idx >= 0) store[idx] = normalized
        } else {
          const client = getDynamoClient()
          const table = getDynamoTableName(collectionName)
          await client.send(new PutCommand({ TableName: table, Item: normalized }))
        }
        invalidateCollectionCache(collectionName)
        return options.returnDocument === 'after' ? normalized : target
      }

      if (!options?.upsert) return null

      const base = {}
      if (filter && typeof filter === 'object' && !Array.isArray(filter)) {
        for (const [key, value] of Object.entries(filter)) {
          if (key === '$or' || key === '$and') continue
          if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date) && !(value instanceof ObjectId) && (value._bsontype !== 'ObjectId')) {
            if ('$in' in value || '$nin' in value || '$ne' in value || '$gt' in value || '$gte' in value || '$lt' in value || '$lte' in value || '$exists' in value || '$regex' in value) {
              continue
            }
          }
          if (PROTECTED_KEYS.has(key) && key !== '_id') continue
          base[key] = toPlain(value)
        }
      }

      const safeUpdate = sanitizeUpdate(update)
      const hasOps = safeUpdate && typeof safeUpdate === 'object' && ('$set' in safeUpdate || '$unset' in safeUpdate || '$inc' in safeUpdate || '$push' in safeUpdate || '$pull' in safeUpdate || '$addToSet' in safeUpdate || '$setOnInsert' in safeUpdate)
      const insertedBase = { ...base }
      if (hasOps) {
        const updated = applyUpdate(insertedBase, update, { isInsert: true })
        Object.assign(insertedBase, updated)
      } else if (safeUpdate && typeof safeUpdate === 'object') {
        Object.assign(insertedBase, safeUpdate)
      }

      const normalized = normalizeDoc(insertedBase, collectionName)
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        store.push(normalized)
      } else {
        const client = getDynamoClient()
        const table = getDynamoTableName(collectionName)
        await client.send(new PutCommand({ TableName: table, Item: normalized }))
      }
      invalidateCollectionCache(collectionName)
      return options.returnDocument === 'after' ? normalized : null
    },
    async findOneAndDelete(filter) {
      const target = await findFirst(collectionName, filter)
      if (!target) return null
      if (!hasAwsCredentials()) {
        const store = memoryItems()
        const idx = store.findIndex((it) => it.PK === target.PK && it.SK === target.SK)
        if (idx >= 0) store.splice(idx, 1)
      } else {
        const client = getDynamoClient()
        const table = getDynamoTableName(collectionName)
        try {
          await client.send(new DeleteCommand({ TableName: table, Key: { PK: target.PK, SK: target.SK } }))
        } catch {
          // Ignore delete errors.
        }
      }
      invalidateCollectionCache(collectionName)
      return target
    },
    async createIndex() { return { ok: 1 } },
    async indexes() { return [] },
    async dropIndex() { return { ok: 1 } },
    async aggregate() { return [] },
    async distinct(field, filter = {}) {
      const items = await scanAll(collectionName)
      const vals = items.filter((it) => matchFilter(it, filter)).map((it) => it?.[field])
      return [...new Set(vals)]
    },
  }
  return coll
}

export default createDynamoCollection