import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { awardsCertificatesModel, publicAward } from '../models/awardsCertificatesModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listAwards = asyncHandler(async (req, res) => {
  const awards = await awardsCertificatesModel
    .find({}, { projection: { title: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ awards: awards.map(publicAward) })
})

export const createAward = asyncHandler(async (req, res) => {
  const title = String(req.body?.title || '').trim()

  if (!title || !req.file) {
    return res.status(400).json({ error: 'Image and title are required.' })
  }

  const publicId = `award-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await awardsCertificatesModel.insertOne({
    title,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    award: publicAward({
      _id: result.insertedId,
      title,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updateAward = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid award id.' })
  }

  const award = await awardsCertificatesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!award) {
    return res.status(404).json({ error: 'Award not found.' })
  }

  const title = String(req.body?.title || '').trim()
  if (!title) {
    return res.status(400).json({ error: 'Title is required.' })
  }

  let imageUrl = award.imageUrl
  let publicId = award.publicId

  if (req.file) {
    const newPublicId = `award-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await awardsCertificatesModel.updateOne(
    { _id: award._id },
    { $set: { title, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && award.publicId) {
    try {
      await deleteImage(award.publicId)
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
    award: publicAward({ _id: award._id, title, imageUrl }),
  })
})

export const deleteAward = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid award id.' })
  }

  const award = await awardsCertificatesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!award) {
    return res.status(404).json({ error: 'Award not found.' })
  }

  await awardsCertificatesModel.deleteOne({ _id: award._id })

  if (award.publicId) {
    try {
      await deleteImage(award.publicId)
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
