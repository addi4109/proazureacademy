import { database } from '../database.js'

export const newsModel = database.collection('news')

export function publicNews(news) {
  return {
    id: news._id.toString(),
    slug: news.slug || news._id.toString(),
    title: news.title,
    summary: news.summary || '',
    imageUrl: news.imageUrl || '',
    content: news.content || '',
    createdAt: news.createdAt ? news.createdAt.toISOString() : '',
  }
}
