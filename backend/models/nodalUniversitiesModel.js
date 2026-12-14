import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const nodalUniversitiesModel = database.collection('nodalUniversities')

export function publicUniversity(university) {
  return {
    id: university._id.toString(),
    name: university.name,
    imageUrl: imageUrlForKey(university.publicId) || university.imageUrl || '',
  }
}
