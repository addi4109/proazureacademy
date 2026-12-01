import { database } from '../mongo.js'

export const executiveTeamModel = database.collection('executiveTeam')

export function publicMember(member) {
  return {
    id: member._id.toString(),
    name: member.name,
    designation: member.designation,
    imageUrl: member.imageUrl,
  }
}
