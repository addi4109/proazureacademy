import { database } from '../mongo.js'

export const awardsCertificatesModel = database.collection('awardsCertificates')

export function publicAward(award) {
  return {
    id: award._id.toString(),
    title: award.title,
    imageUrl: award.imageUrl,
  }
}
