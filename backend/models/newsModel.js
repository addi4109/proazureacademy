import { database } from '../database.js'
import { imageUrlForKey } from '../services/storageService.js'

export const newsModel = database.collection('news')

export function publicNews(news) {
  return {
    id: news._id.toString(),
    slug: news.slug || news._id.toString(),
    title: news.title,
    summary: news.summary || '',
    imageUrl: imageUrlForKey(news.publicId) || news.imageUrl || '',
    content: news.content || '',
    createdAt: news.createdAt ? news.createdAt.toISOString() : '',
  }
}
