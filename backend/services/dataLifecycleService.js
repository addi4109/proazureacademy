import crypto from 'node:crypto'
import { config } from '../config.js'
import { deleteFirebaseAuthUser } from '../lib/firebaseAdmin.js'
import { profilesModel } from '../models/profileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import {
  dataLifecycleEventsModel,
  dataLifecycleJobsModel,
  publicLifecycleJob,
} from '../models/dataLifecycleJobModel.js'

export { publicLifecycleJob }

const PENDING_LIFECYCLE_STATUS = 'pending_deletion'
const FIREBASE_SUCCESS_STATUSES = new Set(['deleted', 'not_found'])
const TERMINAL_JOB_STATUSES = new Set(['completed', 'compensated'])
const RETRYABLE_JOB_STATUSES = new Set([
  'queued',
  'preparing',
  'pending_firebase',
  'pending_cleanup',
  'retrying',
  'running',
  'needs_attention',
])
const EVENT_TYPES = new Set([
  'JOB_CREATED',
  'JOB_UPDATED',
  'JOB_CLAIMED',
  'PENDING_MARKERS_SET',
  'FIREBASE_DELETED',
  'FIREBASE_NOT_FOUND',
  'FIREBASE_NOT_CONFIGURED',
  'FIREBASE_DELETE_FAILED',
  'JOB_RETRY_SCHEDULED',
  'COMPENSATION_STARTED',
  'JOB_COMPENSATED',
  'MONGO_CLEANUP_FAILED',
  'JOB_NEEDS_ATTENTION',
  'JOB_COMPLETED',
  'JOB_CREATE_FAILED',
  'PREPARE_FAILED',
  'JOB_RUN_FAILED',
])
const EVENT_CODES = new Set([
  'FIREBASE_DELETED',
  'FIREBASE_NOT_FOUND',
  'FIREBASE_NOT_CONFIGURED',
  'FIREBASE_FAILED',
  'FIREBASE_TERMINAL',
  'PREPARE_FAILED',
  'JOB_CREATE_FAILED',
  'JOB_RUN_FAILED',
  'MONGO_CLEANUP_FAILED',
  'DUPLICATE_KEY',
  'UNEXPECTED_ERROR',
])
const FIREBASE_ERROR_MESSAGES = {
  not_configured: 'Firebase Admin is not configured.',
  not_found: 'No Firebase identity found for this user.',
  failed: 'Could not delete Firebase Auth user.',
  not_attempted: 'Firebase deletion was not attempted.',
}
const FIREBASE_GENERIC_ERRORS = new Set(Object.values(FIREBASE_ERROR_MESSAGES))

function pick(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null) return value
  }
  return undefined
}

function resolveDeps(options = {}) {
  const mergedConfig = { ...config, ...(options.config || {}) }
  if (options.maxAttempts !== undefined) mergedConfig.dataLifecycleMaxAttempts = options.maxAttempts

  return {
    jobs: pick(options.jobs, options.jobsModel, options.jobsCollection, dataLifecycleJobsModel),
    events: pick(options.events, options.eventsModel, options.eventsCollection, dataLifecycleEventsModel),
    approvals: pick(
      options.approvals,
      options.approvalModel,
      options.registrationApprovalModel,
      registrationApprovalModel,
    ),
    profiles: pick(options.profiles, options.profilesModel, profilesModel),
    deleteFirebaseAuthUser: pick(options.deleteFirebaseAuthUser, options.firebase, deleteFirebaseAuthUser),
    config: mergedConfig,
    now: pick(options.now, null),
    id: pick(options.id, null),
    backoffMs: pick(options.backoffMs, 30_000),
    maxBackoffMs: pick(options.maxBackoffMs, 600_000),
    log: pick(options.log, () => {}),
  }
}

function nowMs(deps) {
  const value = typeof deps.now === 'function' ? deps.now() : deps.now
  if (value instanceof Date) return value.getTime()
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : Date.now()
}

function newId(deps) {
  const value = typeof deps.id === 'function' ? deps.id() : deps.id
  return String(value || crypto.randomUUID())
}

function maxAttemptsFor(deps) {
  const value = Number(deps.config?.dataLifecycleMaxAttempts)
  return Number.isInteger(value) && value > 0 ? value : 5
}

function nextAttemptDelay(deps, attempts) {
  const base = Math.max(1, Number(deps.backoffMs) || 30_000)
  const ceiling = Math.max(base, Number(deps.maxBackoffMs) || 600_000)
  return Math.min(ceiling, base * 2 ** Math.max(0, attempts - 1))
}

function nextAttemptAt(deps, attempts) {
  return new Date(nowMs(deps) + nextAttemptDelay(deps, attempts))
}

function isScopedFilter(filter) {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return false
  const keys = Object.keys(filter)
  if (!keys.length) return false

  const emptyIn = keys.every((key) => Array.isArray(filter[key]?.$in) && filter[key].$in.length === 0)
  if (emptyIn) return false
  if (keys.length === 1 && keys[0] === '$or') {
    return Array.isArray(filter.$or) && filter.$or.length > 0
  }
  return true
}

function assertScopedFilter(filter) {
  if (!isScopedFilter(filter)) {
    const error = new Error('Unscoped lifecycle operation rejected.')
    error.code = 'INVALID_SCOPE'
    throw error
  }
}

async function queryDocuments(collection, filter, options = {}) {
  if (!collection || typeof collection.find !== 'function') return []
  assertScopedFilter(filter)

  let cursor = collection.find(filter)
  if (cursor && typeof cursor.then === 'function') cursor = await cursor
  if (Array.isArray(cursor)) return cursor
  if (cursor && typeof cursor.sort === 'function') cursor = cursor.sort(options.sort || { createdAt: 1 })
  if (cursor && typeof cursor.limit === 'function') cursor = cursor.limit(options.limit || 100)
  if (cursor && typeof cursor.then === 'function') cursor = await cursor
  if (Array.isArray(cursor)) return cursor
  if (cursor && typeof cursor.toArray === 'function') return cursor.toArray()
  return []
}

async function findOneDocument(collection, filter) {
  if (!collection || typeof collection.findOne !== 'function') return null
  assertScopedFilter(filter)
  return collection.findOne(filter)
}

function idsFrom(documents) {
  const seen = new Set()
  const ids = []
  for (const document of documents || []) {
    const id = document?._id ?? document?.id
    if (id === undefined || id === null) continue
    const key = String(id)
    if (seen.has(key)) continue
    seen.add(key)
    ids.push(id)
  }
  return ids
}

async function captureFor(collection, primaryFilter, fallbackFilter) {
  let documents = primaryFilter
    ? await queryDocuments(collection, primaryFilter, { limit: 1000 })
    : []
  if (!documents.length && fallbackFilter) {
    documents = await queryDocuments(collection, fallbackFilter, { limit: 1000 })
  }
  return documents
}

async function captureTargets(deps, input) {
  const approvals = await captureFor(
    deps.approvals,
    input.approvalFilter,
    input.fallbackSource === 'approval' ? input.targetFilter : null,
  )
  const profiles = await captureFor(
    deps.profiles,
    input.profileFilter,
    input.fallbackSource === 'profile' ? input.targetFilter : null,
  )

  return {
    approvalIds: idsFrom(approvals),
    profileIds: idsFrom(profiles),
  }
}

function pendingMarkers(deps, job) {
  return {
    $set: {
      deletionJobId: String(job.id),
      lifecycleStatus: PENDING_LIFECYCLE_STATUS,
      pendingDeletionAt: new Date(nowMs(deps)),
    },
  }
}

function clearedMarkers() {
  return {
    $set: {
      deletionJobId: '',
      lifecycleStatus: '',
      pendingDeletionAt: null,
    },
  }
}

async function markPending(deps, job, captured) {
  const update = pendingMarkers(deps, job)
  await Promise.all([
    captured.approvalIds.length
      ? deps.approvals.updateMany({ _id: { $in: captured.approvalIds } }, update)
      : Promise.resolve(),
    captured.profileIds.length
      ? deps.profiles.updateMany({ _id: { $in: captured.profileIds } }, update)
      : Promise.resolve(),
  ])
}

async function clearMarkers(deps, job, captured) {
  const update = clearedMarkers()
  await Promise.all([
    captured.approvalIds.length
      ? deps.approvals.updateMany({ _id: { $in: captured.approvalIds } }, update)
      : Promise.resolve(),
    captured.profileIds.length
      ? deps.profiles.updateMany({ _id: { $in: captured.profileIds } }, update)
      : Promise.resolve(),
  ])
}

function errorCode(error, fallback = 'UNEXPECTED_ERROR') {
  const raw = String(error?.code || error?.status || '').toLowerCase()
  const mapped = {
    11000: 'DUPLICATE_KEY',
    duplicate_key: 'DUPLICATE_KEY',
    not_configured: 'FIREBASE_NOT_CONFIGURED',
    firebase_not_configured: 'FIREBASE_NOT_CONFIGURED',
    not_found: 'FIREBASE_NOT_FOUND',
    failed: 'FIREBASE_FAILED',
    prepare_failed: 'PREPARE_FAILED',
    mongo_cleanup_failed: 'MONGO_CLEANUP_FAILED',
  }
  if (mapped[raw]) return mapped[raw]
  if (EVENT_CODES.has(String(error?.code))) return String(error.code)
  return EVENT_CODES.has(fallback) ? fallback : 'UNEXPECTED_ERROR'
}

async function appendEvent(deps, job, type, code = '') {
  const eventType = EVENT_TYPES.has(type) ? type : 'JOB_UPDATED'
  const eventCode = EVENT_CODES.has(code) ? code : ''
  try {
    await deps.events.insertOne({
      jobId: String(job?.id || ''),
      type: eventType,
      code: eventCode,
      status: String(job?.status || ''),
      attempts: Number(job?.attempts) || 0,
      at: new Date(nowMs(deps)),
    })
  } catch {
    deps.log('data_lifecycle_event_write_failed', { code: 'EVENT_WRITE_FAILED' })
  }
}

async function saveJob(deps, job, patch) {
  Object.assign(job, patch)
  job.updatedAt = new Date(nowMs(deps))
  await deps.jobs.updateOne(
    { id: String(job.id) },
    { $set: { ...patch, updatedAt: job.updatedAt } },
  )
  return job
}

function sanitizeFirebaseResult(value) {
  const requested = String(value?.status || '').trim().toLowerCase()
  const status = ['deleted', 'not_found', 'not_configured', 'failed'].includes(requested)
    ? requested
    : requested === 'not_attempted'
      ? 'not_attempted'
      : value?.ok
        ? 'deleted'
        : 'failed'
  const ok = FIREBASE_SUCCESS_STATUSES.has(status)

  const forwardedError = FIREBASE_GENERIC_ERRORS.has(value?.error) ? value.error : ''
  const error = forwardedError || FIREBASE_ERROR_MESSAGES[status] || FIREBASE_ERROR_MESSAGES.failed

  return {
    ok,
    status,
    ...(ok && !forwardedError ? {} : { error }),
  }
}

function resultFromJob(job) {
  return {
    ok: job?.status === 'completed',
    firebase: sanitizeFirebaseResult(job?.firebaseResult || { status: job?.firebaseStatus || 'not_attempted' }),
    deleted: {
      approvals: Number(job?.deleted?.approvals) || 0,
      profiles: Number(job?.deleted?.profiles) || 0,
    },
    lifecycle: publicLifecycleJob(job || {}),
  }
}

function makeIdempotencyKey(input = {}) {
  if (input.idempotencyKey) {
    return crypto.createHash('sha256').update(String(input.idempotencyKey)).digest('hex')
  }

  const uid = String(input.identity?.uid || '').trim()
  const email = String(input.identity?.email || '').trim().toLowerCase()
  const scope = String(input.idempotencyScope || '').trim()
  const fallback = input.targetFilter ? JSON.stringify(input.targetFilter) : ''
  const material = [
    uid ? `uid:${uid}` : '',
    email ? `email:${email}` : '',
    scope ? `scope:${scope}` : '',
    fallback,
  ]
    .filter(Boolean)
    .join('|')

  return crypto.createHash('sha256').update(material).digest('hex')
}

async function compensateJob(job, deps, code) {
  const captured = job.captured || { approvalIds: [], profileIds: [] }
  await clearMarkers(deps, job, captured)
  await appendEvent(deps, job, 'COMPENSATION_STARTED', code)
  await saveJob(deps, job, {
    status: 'compensated',
    firebaseCompleted: false,
    nextAttemptAt: null,
    lastErrorCode: code,
  })
  await appendEvent(deps, job, 'JOB_COMPENSATED', code)
}

async function cleanupAndFinalize(job, deps) {
  const captured = job.captured || { approvalIds: [], profileIds: [] }
  const deleted = { approvals: 0, profiles: 0 }
  let failed = false

  try {
    const result = await deps.approvals.deleteMany({ _id: { $in: captured.approvalIds || [] } })
    deleted.approvals = Number(result?.deletedCount) || 0
  } catch {
    failed = true
    await appendEvent(deps, job, 'MONGO_CLEANUP_FAILED', 'MONGO_CLEANUP_FAILED')
  }

  try {
    const result = await deps.profiles.deleteMany({ _id: { $in: captured.profileIds || [] } })
    deleted.profiles = Number(result?.deletedCount) || 0
  } catch {
    failed = true
    await appendEvent(deps, job, 'MONGO_CLEANUP_FAILED', 'MONGO_CLEANUP_FAILED')
  }

  if (failed) {
    await saveJob(deps, job, {
      status: 'needs_attention',
      deleted,
      nextAttemptAt: nextAttemptAt(deps, Number(job.attempts) || 1),
      lastErrorCode: 'MONGO_CLEANUP_FAILED',
    })
    await appendEvent(deps, job, 'JOB_NEEDS_ATTENTION', 'MONGO_CLEANUP_FAILED')
    return resultFromJob(job)
  }

  await saveJob(deps, job, {
    status: 'completed',
    deleted,
    nextAttemptAt: null,
    lastErrorCode: '',
  })
  await appendEvent(deps, job, 'JOB_COMPLETED')
  return resultFromJob(job)
}

async function executeJob(job, deps) {
  if (!job) return resultFromJob(job)
  if (TERMINAL_JOB_STATUSES.has(job.status)) return resultFromJob(job)
  if (job.firebaseCompleted) return cleanupAndFinalize(job, deps)

  const maxAttempts = maxAttemptsFor(deps)
  const attempts = Number(job.attempts) || 0
  if (attempts >= maxAttempts) {
    await compensateJob(job, deps, 'FIREBASE_TERMINAL')
    return resultFromJob(job)
  }

  await saveJob(deps, job, {
    status: 'running',
    attempts: attempts + 1,
    nextAttemptAt: new Date(
      nowMs(deps) + Math.max(30_000, nextAttemptDelay(deps, attempts + 1)),
    ),
  })

  let firebaseResult
  try {
    firebaseResult = sanitizeFirebaseResult(
      await deps.deleteFirebaseAuthUser({
        uid: String(job.identity?.uid || ''),
        email: String(job.identity?.email || ''),
      }),
    )
  } catch (error) {
    firebaseResult = sanitizeFirebaseResult({ status: 'failed' })
    await appendEvent(deps, job, 'FIREBASE_DELETE_FAILED', errorCode(error, 'FIREBASE_FAILED'))
  }

  if (FIREBASE_SUCCESS_STATUSES.has(firebaseResult.status)) {
    await saveJob(deps, job, {
      firebaseResult,
      firebaseStatus: firebaseResult.status,
      firebaseCompleted: true,
    })
    await appendEvent(
      deps,
      job,
      firebaseResult.status === 'not_found' ? 'FIREBASE_NOT_FOUND' : 'FIREBASE_DELETED',
      firebaseResult.status === 'not_found' ? 'FIREBASE_NOT_FOUND' : 'FIREBASE_DELETED',
    )
    return cleanupAndFinalize(job, deps)
  }

  const code =
    firebaseResult.status === 'not_configured' ? 'FIREBASE_NOT_CONFIGURED' : 'FIREBASE_FAILED'
  await appendEvent(
    deps,
    job,
    firebaseResult.status === 'not_configured' ? 'FIREBASE_NOT_CONFIGURED' : 'FIREBASE_DELETE_FAILED',
    code,
  )
  await saveJob(deps, job, {
    firebaseResult,
    firebaseStatus: firebaseResult.status,
    lastErrorCode: code,
  })

  if (firebaseResult.status === 'not_configured' || attempts + 1 >= maxAttempts) {
    await compensateJob(job, deps, code)
    return resultFromJob(job)
  }

  await saveJob(deps, job, {
    status: 'retrying',
    nextAttemptAt: nextAttemptAt(deps, attempts + 1),
  })
  await appendEvent(deps, job, 'JOB_RETRY_SCHEDULED', code)
  return resultFromJob(job)
}

export async function createDeleteJob(input = {}, options = {}) {
  const deps = resolveDeps(options)
  const idempotencyKey = makeIdempotencyKey(input)

  try {
    const captured = await captureTargets(deps, input)
    const existing = await findOneDocument(deps.jobs, { idempotencyKey })
    if (existing) {
      const due = !existing.nextAttemptAt || new Date(existing.nextAttemptAt).getTime() <= nowMs(deps)
      if (TERMINAL_JOB_STATUSES.has(existing.status) || !due) return resultFromJob(existing)
      return executeJob(existing, deps)
    }

    const id = newId(deps)
    const job = {
      id,
      idempotencyKey,
      deletionJobId: id,
      source: String(input.source || ''),
      targetFilter: input.targetFilter || null,
      identity: {
        uid: String(input.identity?.uid || '').trim(),
        email: String(input.identity?.email || '').trim().toLowerCase(),
      },
      captured,
      status: 'preparing',
      attempts: 0,
      maxAttempts: maxAttemptsFor(deps),
      firebaseStatus: 'not_attempted',
      firebaseCompleted: false,
      firebaseResult: { ok: false, status: 'not_attempted' },
      deleted: { approvals: 0, profiles: 0 },
      lastErrorCode: '',
      nextAttemptAt: null,
      createdAt: new Date(nowMs(deps)),
      updatedAt: new Date(nowMs(deps)),
    }

    await deps.jobs.insertOne(job)
    await appendEvent(deps, job, 'JOB_CREATED')

    try {
      await markPending(deps, job, captured)
      await saveJob(deps, job, { status: 'pending_firebase' })
      await appendEvent(deps, job, 'PENDING_MARKERS_SET')
    } catch (error) {
      await clearMarkers(deps, job, captured)
      await appendEvent(deps, job, 'PREPARE_FAILED', errorCode(error, 'PREPARE_FAILED'))
      await saveJob(deps, job, {
        status: 'compensated',
        lastErrorCode: 'PREPARE_FAILED',
        nextAttemptAt: null,
      })
      await appendEvent(deps, job, 'JOB_COMPENSATED', 'PREPARE_FAILED')
      return resultFromJob(job)
    }

    return executeJob(job, deps)
  } catch (error) {
    const code = errorCode(error, 'JOB_CREATE_FAILED')
    if (error?.code === 11000) {
      const existing = await findOneDocument(deps.jobs, { idempotencyKey })
      if (existing) return executeJob(existing, deps)
    }

    await appendEvent(deps, { id: '', status: 'failed' }, 'JOB_CREATE_FAILED', code)
    return {
      ok: false,
      firebase: sanitizeFirebaseResult({ status: 'not_attempted' }),
      deleted: { approvals: 0, profiles: 0 },
      lifecycle: publicLifecycleJob({
        id: '',
        status: 'failed',
        attempts: 0,
        maxAttempts: maxAttemptsFor(deps),
        lastErrorCode: code,
        firebaseStatus: 'not_attempted',
      }),
    }
  }
}

export async function runJob(job, options = {}) {
  const deps = resolveDeps(options)
  return executeJob(job, deps)
}

async function claimDueJobsWith(deps, options = {}) {
  const limit = Math.max(1, Number(options.limit) || 10)
  const dueDate = new Date(nowMs(deps))
  const statuses = [...RETRYABLE_JOB_STATUSES]

  const due = await queryDocuments(
    deps.jobs,
    { status: { $in: statuses }, nextAttemptAt: { $lte: dueDate } },
    { sort: { nextAttemptAt: 1 }, limit },
  )

  const claimed = []
  for (const job of due) {
    const update = {
      $set: { status: 'running', claimedAt: dueDate, updatedAt: dueDate },
    }
    const result = await deps.jobs.findOneAndUpdate(
      { id: String(job.id), status: { $in: statuses }, nextAttemptAt: { $lte: dueDate } },
      update,
      { returnDocument: 'after' },
    )
    const document = result?.value || result
    if (document) claimed.push(applyUpdate(document, update))
  }

  return claimed
}

function applyUpdate(document, update) {
  if (!document) return null
  const next = { ...document }
  if (update?.$set) Object.assign(next, update.$set)
  if (update?.$unset) {
    for (const key of Object.keys(update.$unset)) delete next[key]
  }
  return next
}

export async function claimDueJobs(options = {}) {
  const deps = resolveDeps(options)
  return claimDueJobsWith(deps, options)
}

export async function runDueJobs(options = {}) {
  const deps = resolveDeps(options)
  const claimed = await claimDueJobsWith(deps, options)
  const results = []

  for (const job of claimed) {
    try {
      results.push(await executeJob(job, deps))
    } catch (error) {
      const code = errorCode(error, 'JOB_RUN_FAILED')
      await appendEvent(deps, job, 'JOB_RUN_FAILED', code)
      await saveJob(deps, job, {
        status: 'needs_attention',
        lastErrorCode: code,
        nextAttemptAt: nextAttemptAt(deps, Number(job.attempts) || 1),
      })
      results.push(resultFromJob(job))
    }
  }

  return results
}

export async function retryJob(jobId, options = {}) {
  const deps = resolveDeps(options)
  const job = await findOneDocument(deps.jobs, { id: String(jobId) })
  if (!job) {
    return {
      ok: false,
      firebase: sanitizeFirebaseResult({ status: 'not_attempted' }),
      deleted: { approvals: 0, profiles: 0 },
      lifecycle: publicLifecycleJob({ id: String(jobId), status: 'not_found' }),
    }
  }
  if (TERMINAL_JOB_STATUSES.has(job.status)) return resultFromJob(job)

  await saveJob(deps, job, { status: 'running', nextAttemptAt: null })
  return executeJob(job, deps)
}

export async function getJobStatus(jobId, options = {}) {
  const deps = resolveDeps(options)
  const filter = options.byIdempotencyKey
    ? { idempotencyKey: String(jobId) }
    : { id: String(jobId) }
  const job = await findOneDocument(deps.jobs, filter)
  return job ? publicLifecycleJob(job) : null
}
