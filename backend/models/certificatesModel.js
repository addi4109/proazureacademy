import { database } from '../database.js'

export const certificatesModel = database.collection('certificates')

function sameKey(first, second) {
  return JSON.stringify(first) === JSON.stringify(second)
}

// Reuse an equivalent index when it already exists under another name, which
// Database reports as an index conflict rather than a no-op.
async function ensureIndex(keys, options) {
  try {
    await certificatesModel.createIndex(keys, options)
  } catch (error) {
    if (error?.code !== 85 && error?.code !== 86) throw error

    const existing = (await certificatesModel.indexes()).find((index) =>
      sameKey(index.key, keys),
    )
    if (!existing) throw error
    if (options.unique && !existing.unique) {
      await certificatesModel.dropIndex(existing.name)
      await certificatesModel.createIndex(keys, options)
    }
  }
}

export async function ensureCertificateIndexes() {
  // Drop a legacy unique index that keyed certificates by firebaseUid, which
  // is no longer stored and caused every issue attempt to fail with a
  // duplicate-key error on { firebaseUid: null, courseId }.
  try {
    await certificatesModel.dropIndex('certificates_identity_course')
  } catch (error) {
    if (error?.code !== 27 && error?.codeName !== 'IndexNotFound') throw error
  }

  await Promise.all([
    ensureIndex(
      { accountId: 1, courseId: 1 },
      { name: 'certificate_account_course', unique: true },
    ),
    ensureIndex(
      { certificateNumber: 1 },
      { name: 'certificate_number', unique: true },
    ),
  ])
}
