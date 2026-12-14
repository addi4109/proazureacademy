import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const awardsCertificatesModel = database.collection('awardsCertificates')

export function publicAward(award) {
  return {
    id: award._id.toString(),
    title: award.title,
    imageUrl: imageUrlForKey(award.publicId) || award.imageUrl || '',
  }
}
