import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { nodalUniversitiesModel, publicUniversity } from '../models/nodalUniversitiesModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listUniversities = asyncHandler(async (req, res) => {
  const universities = await nodalUniversitiesModel
    .find({}, { projection: { name: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ universities: universities.map(publicUniversity) })
})

export const createUniversity = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()

  if (!name || !req.file) {
    return res.status(400).json({ error: 'Logo and university name are required.' })
  }

  const publicId = `university-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await nodalUniversitiesModel.insertOne({
    name,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    university: publicUniversity({
      _id: result.insertedId,
      name,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updateUniversity = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid university id.' })
  }

  const university = await nodalUniversitiesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!university) {
    return res.status(404).json({ error: 'University not found.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'University name is required.' })
  }
  if (!req.file && !university.imageUrl) {
    return res.status(400).json({ error: 'Logo is required.' })
  }

  let imageUrl = university.imageUrl
  let publicId = university.publicId

  if (req.file) {
    const newPublicId = `university-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await nodalUniversitiesModel.updateOne(
    { _id: university._id },
    { $set: { name, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && university.publicId) {
    try {
      await deleteImage(university.publicId)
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
    university: publicUniversity({ _id: university._id, name, imageUrl }),
  })
})

export const deleteUniversity = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid university id.' })
  }

  const university = await nodalUniversitiesModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!university) {
    return res.status(404).json({ error: 'University not found.' })
  }

  await nodalUniversitiesModel.deleteOne({ _id: university._id })

  if (university.publicId) {
    try {
      await deleteImage(university.publicId)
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
