import { database } from '../database.js'

export const nodalUniversitiesModel = database.collection('nodalUniversities')

export function publicUniversity(university) {
  return {
    id: university._id.toString(),
    name: university.name,
    imageUrl: university.imageUrl || '',
  }
}
