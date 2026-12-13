import { database } from '../database.js'

export const executiveTeamModel = database.collection('executiveTeam')

export function publicMember(member) {
  return {
    id: member._id.toString(),
    name: member.name,
    designation: member.designation,
    about: String(member.about || ''),
    imageUrl: member.imageUrl,
  }
}
