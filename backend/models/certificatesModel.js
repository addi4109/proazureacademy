import { database } from '../mongo.js'

export const certificatesModel = database.collection('certificates')

export async function ensureCertificateIndexes() {
  await Promise.all([
    certificatesModel.createIndex(
      { accountId: 1, courseId: 1 },
      { name: 'certificate_account_course', unique: true },
    ),
    certificatesModel.createIndex(
      { certificateNumber: 1 },
      { name: 'certificate_number', unique: true },
    ),
  ])
}
