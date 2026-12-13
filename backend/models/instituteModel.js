import { database } from '../database.js'

export const institutesModel = database.collection('institutes')

export function publicInstitute(institute) {
  return {
    id: institute._id.toString(),
    instituteId: String(institute.instituteId || ''),
    instituteName: institute.instituteName || '',
    createdAt: institute.createdAt ? new Date(institute.createdAt).toISOString() : '',
  }
}
