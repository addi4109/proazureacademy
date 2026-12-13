import { database } from '../database.js'

export const placementsModel = database.collection('placements')

export function publicPlacement(placement) {
  return {
    id: placement._id.toString(),
    name: placement.name,
    imageUrl: placement.imageUrl,
  }
}