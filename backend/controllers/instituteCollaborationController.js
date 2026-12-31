import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import {
  instituteCollaborationModel,
  publicInstituteCollaboration,
} from '../models/instituteCollaborationModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listInstituteCollaborations = asyncHandler(async (req, res) => {
  const institutes = await instituteCollaborationModel
    .find({}, { projection: { name: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ institutes: institutes.map(publicInstituteCollaboration) })
})

export const createInstituteCollaboration = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()

  if (!name || !req.file) {
    return res.status(400).json({ error: 'Logo and institute name are required.' })
  }

  const publicId = `institute-collaboration-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await instituteCollaborationModel.insertOne({
    name,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    institute: publicInstituteCollaboration({
      _id: result.insertedId,
      name,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updateInstituteCollaboration = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid institute id.' })
  }

  const institute = await instituteCollaborationModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!institute) {
    return res.status(404).json({ error: 'Institute not found.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'Institute name is required.' })
  }
  if (!req.file && !institute.imageUrl) {
    return res.status(400).json({ error: 'Logo is required.' })
  }

  let imageUrl = institute.imageUrl
  let publicId = institute.publicId

  if (req.file) {
    const newPublicId = `institute-collaboration-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await instituteCollaborationModel.updateOne(
    { _id: institute._id },
    { $set: { name, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && institute.publicId) {
    try {
      await deleteImage(institute.publicId)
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
    institute: publicInstituteCollaboration({ _id: institute._id, name, imageUrl }),
  })
})

export const deleteInstituteCollaboration = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid institute id.' })
  }

  const institute = await instituteCollaborationModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!institute) {
    return res.status(404).json({ error: 'Institute not found.' })
  }

  await instituteCollaborationModel.deleteOne({ _id: institute._id })

  if (institute.publicId) {
    try {
      await deleteImage(institute.publicId)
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
