import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const corporatePartnersModel = database.collection('corporatePartners')

export function publicPartner(partner) {
  return {
    id: partner._id.toString(),
    name: partner.name,
    imageUrl: imageUrlForKey(partner.publicId) || partner.imageUrl || '',
  }
}
