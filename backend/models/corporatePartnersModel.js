import { database } from '../database.js'

export const corporatePartnersModel = database.collection('corporatePartners')

export function publicPartner(partner) {
  return {
    id: partner._id.toString(),
    name: partner.name,
    imageUrl: partner.imageUrl,
  }
}
