import * as dbModule from '../database.js'

const resolveDatabase = dbModule.getDatabase || (() => dbModule.database)
const database = resolveDatabase()

export const dataLifecycleJobsModel = database.collection('dataLifecycleJobs')
export const dataLifecycleEventsModel = database.collection('dataLifecycleEvents')

export function publicLifecycleJob(job) {
  return {
    id: String(job?.id || job?._id || ''),
    status: String(job?.status || 'unknown'),
    attempts: Number(job?.attempts) || 0,
    maxAttempts: Number(job?.maxAttempts) || 0,
    deletionJobId: String(job?.deletionJobId || job?.id || ''),
    firebaseStatus: String(job?.firebaseStatus || 'not_attempted'),
    nextAttemptAt: job?.nextAttemptAt ? new Date(job.nextAttemptAt).toISOString() : null,
    lastErrorCode: String(job?.lastErrorCode || ''),
    createdAt: job?.createdAt ? new Date(job.createdAt).toISOString() : null,
    updatedAt: job?.updatedAt ? new Date(job.updatedAt).toISOString() : null,
  }
}

export async function ensureDataLifecycleIndexes() {
  await Promise.all([
    dataLifecycleJobsModel.createIndex(
      { idempotencyKey: 1 },
      { name: 'data_lifecycle_jobs_idempotency', unique: true },
    ),
    dataLifecycleJobsModel.createIndex(
      { status: 1, nextAttemptAt: 1 },
      { name: 'data_lifecycle_jobs_due' },
    ),
    dataLifecycleJobsModel.createIndex(
      { createdAt: 1 },
      { name: 'data_lifecycle_jobs_created' },
    ),
    dataLifecycleEventsModel.createIndex(
      { jobId: 1, at: 1 },
      { name: 'data_lifecycle_events_job' },
    ),
  ])
}
