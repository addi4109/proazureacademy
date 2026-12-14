import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const placementsModel = database.collection('placements')

export function publicPlacement(placement) {
  return {
    id: placement._id.toString(),
    name: placement.name,
    imageUrl: imageUrlForKey(placement.publicId) || placement.imageUrl || '',
  }
}