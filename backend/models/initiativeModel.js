import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const initiativesModel = database.collection('initiatives')

export const initiativeTitles = {
  'faculty-development': 'Faculty Excellence & Development',
  'entrepreneurship-development': 'Entrepreneurship & Innovation',
  'research-and-publications': 'Research, Innovation & Publications',
  'digital-empowerment': 'Digital Literacy & Transformation',
  'industry-institute-interaction': 'Industry-Institute Collaboration',
}

export function isValidInitiativeSlug(slug) {
  return Object.prototype.hasOwnProperty.call(initiativeTitles, slug)
}

export function publicInitiative(initiative) {
  return {
    slug: initiative.slug,
    title: initiative.title,
    frameworkImageUrl: imageUrlForKey(initiative.frameworkPublicId) || initiative.frameworkImageUrl || '',
    programs: (initiative.programs || []).map((program) => ({
      id: program._id.toString(),
      name: program.name,
    })),
  }
}
