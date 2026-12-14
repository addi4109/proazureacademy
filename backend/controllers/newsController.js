import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { newsModel, publicNews } from '../models/newsModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

function slugify(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70)
}

export const listNews = asyncHandler(async (req, res) => {
  const newsItems = await newsModel
    .find({}, { projection: { title: 1, slug: 1, summary: 1, imageUrl: 1, publicId: 1, createdAt: 1 } })
    .sort({ createdAt: -1 })
    .toArray()
  res.json({ news: newsItems.map(publicNews) })
})

export const getNews = asyncHandler(async (req, res) => {
  const identifier = req.params.identifier
  const query = ObjectId.isValid(identifier)
    ? { $or: [{ slug: identifier }, { _id: new ObjectId(identifier) }] }
    : { slug: identifier }
  const news = await newsModel.findOne(query)

  if (!news) {
    return res.status(404).json({ error: 'News not found.' })
  }

  res.json({ news: publicNews(news) })
})

export const createNews = asyncHandler(async (req, res) => {
  const title = String(req.body?.title || '').trim()
  const summary = String(req.body?.summary || '').trim()
  const content = String(req.body?.content || '').trim()

  if (!title || !req.file) {
    return res.status(400).json({ error: 'Image and news title are required.' })
  }

  const publicId = `news-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const slug = `${slugify(title) || 'news'}-${crypto.randomBytes(3).toString('hex')}`
  const result = await newsModel.insertOne({
    title,
    slug,
    summary,
    content,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    news: publicNews({
      _id: result.insertedId,
      title,
      slug,
      summary,
      content,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updateNews = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid news id.' })
  }

  const news = await newsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!news) {
    return res.status(404).json({ error: 'News not found.' })
  }

  const title = String(req.body?.title || '').trim()
  const summary = String(req.body?.summary || '').trim()
  const content = String(req.body?.content || '').trim()
  if (!title) {
    return res.status(400).json({ error: 'News title is required.' })
  }

  let imageUrl = news.imageUrl
  let publicId = news.publicId

  if (req.file) {
    const newPublicId = `news-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await newsModel.updateOne(
    { _id: news._id },
    { $set: { title, summary, content, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && news.publicId) {
    try {
      await deleteImage(news.publicId)
    } catch (error) {
      error = {
        name: error?.name,
        code: error?.code,
        status: error?.status,
        message: String(error?.message || '').replace(/\?[^\s]*/g, ''),
      }
      logServerError('storage_delete_failed', error, req)
    }
  }

  res.json({
    news: publicNews({ _id: news._id, slug: news.slug, title, summary, content, imageUrl }),
  })
})

export const deleteNews = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid news id.' })
  }

  const news = await newsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!news) {
    return res.status(404).json({ error: 'News not found.' })
  }

  await newsModel.deleteOne({ _id: news._id })

  if (news.publicId) {
    try {
      await deleteImage(news.publicId)
    } catch (error) {
      error = {
        name: error?.name,
        code: error?.code,
        status: error?.status,
        message: String(error?.message || '').replace(/\?[^\s]*/g, ''),
      }
      logServerError('storage_delete_failed', error, req)
    }
  }

  res.json({ ok: true })
})
