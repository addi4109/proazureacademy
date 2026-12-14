import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { corporatePartnersModel, publicPartner } from '../models/corporatePartnersModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listPartners = asyncHandler(async (req, res) => {
  const partners = await corporatePartnersModel
    .find({}, { projection: { name: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ partners: partners.map(publicPartner) })
})

export const createPartner = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()

  if (!name || !req.file) {
    return res.status(400).json({ error: 'Logo and company name are required.' })
  }

  const publicId = `partner-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await corporatePartnersModel.insertOne({
    name,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    partner: publicPartner({
      _id: result.insertedId,
      name,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updatePartner = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid partner id.' })
  }

  const partner = await corporatePartnersModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!partner) {
    return res.status(404).json({ error: 'Partner not found.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'Company name is required.' })
  }

  let imageUrl = partner.imageUrl
  let publicId = partner.publicId

  if (req.file) {
    const newPublicId = `partner-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await corporatePartnersModel.updateOne(
    { _id: partner._id },
    { $set: { name, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && partner.publicId) {
    try {
      await deleteImage(partner.publicId)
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
    partner: publicPartner({ _id: partner._id, name, imageUrl }),
  })
})

export const deletePartner = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid partner id.' })
  }

  const partner = await corporatePartnersModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!partner) {
    return res.status(404).json({ error: 'Partner not found.' })
  }

  await corporatePartnersModel.deleteOne({ _id: partner._id })

  if (partner.publicId) {
    try {
      await deleteImage(partner.publicId)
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
