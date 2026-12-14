import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { placementsModel, publicPlacement } from '../models/placementsModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listPlacements = asyncHandler(async (req, res) => {
  const placements = await placementsModel
    .find({}, { projection: { name: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ placements: placements.map(publicPlacement) })
})

export const createPlacement = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()

  if (!name || !req.file) {
    return res.status(400).json({ error: 'Logo and company name are required.' })
  }

  const publicId = `placement-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await placementsModel.insertOne({
    name,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    placement: publicPlacement({
      _id: result.insertedId,
      name,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updatePlacement = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid placement id.' })
  }

  const placement = await placementsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!placement) {
    return res.status(404).json({ error: 'Placement not found.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'Company name is required.' })
  }

  let imageUrl = placement.imageUrl
  let publicId = placement.publicId

  if (req.file) {
    const newPublicId = `placement-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await placementsModel.updateOne(
    { _id: placement._id },
    { $set: { name, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && placement.publicId) {
    try {
      await deleteImage(placement.publicId)
    } catch (error) {
      logServerError('storage_delete_failed', error, req)
    }
  }

  res.json({
    placement: publicPlacement({ _id: placement._id, name, imageUrl }),
  })
})

export const deletePlacement = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid placement id.' })
  }

  const placement = await placementsModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!placement) {
    return res.status(404).json({ error: 'Placement not found.' })
  }

  await placementsModel.deleteOne({ _id: placement._id })

  if (placement.publicId) {
    try {
      await deleteImage(placement.publicId)
    } catch (error) {
      logServerError('storage_delete_failed', error, req)
    }
  }

  res.json({ ok: true })
})