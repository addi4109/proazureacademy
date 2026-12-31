import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const instituteCollaborationModel = database.collection('instituteCollaboration')

export function publicInstituteCollaboration(institute) {
  return {
    id: institute._id.toString(),
    name: institute.name,
    imageUrl: imageUrlForKey(institute.publicId || institute.imageUrl),
  }
}
