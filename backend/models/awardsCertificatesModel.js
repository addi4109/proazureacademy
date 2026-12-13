import { database } from '../database.js'

export const awardsCertificatesModel = database.collection('awardsCertificates')

export function publicAward(award) {
  return {
    id: award._id.toString(),
    title: award.title,
    imageUrl: award.imageUrl,
  }
}
