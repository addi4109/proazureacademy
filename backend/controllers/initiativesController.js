import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import {
  initiativesModel,
  initiativeTitles,
  isValidInitiativeSlug,
  publicInitiative,
} from '../models/initiativeModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const getInitiative = asyncHandler(async (req, res) => {
  const { slug } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }

  const initiative = await initiativesModel.findOne({ slug })
  res.json({
    initiative: initiative
      ? publicInitiative(initiative)
      : { slug, title: initiativeTitles[slug], frameworkImageUrl: '', programs: [] },
  })
})

export const uploadFramework = asyncHandler(async (req, res) => {
  const { slug } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }
  if (!req.file) {
    return res.status(400).json({ error: 'Framework image is required.' })
  }

  const existing = await initiativesModel.findOne({ slug })
  const publicId = `framework-${slug}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)

  await initiativesModel.updateOne(
    { slug },
    {
      $set: {
        title: initiativeTitles[slug],
        frameworkImageUrl: uploaded.secure_url,
        frameworkPublicId: uploaded.public_id,
        updatedAt: new Date(),
      },
      $setOnInsert: { programs: [], createdAt: new Date() },
    },
    { upsert: true },
  )

  if (existing?.frameworkPublicId) {
    try {
      await deleteImage(existing.frameworkPublicId)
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

  const updated = await initiativesModel.findOne({ slug })
  res.json({ initiative: publicInitiative(updated) })
})

export const deleteFramework = asyncHandler(async (req, res) => {
  const { slug } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }

  const initiative = await initiativesModel.findOne({ slug })
  if (!initiative?.frameworkImageUrl) {
    return res.json({ ok: true })
  }

  await initiativesModel.updateOne(
    { slug },
    {
      $set: { frameworkImageUrl: '', updatedAt: new Date() },
      $unset: { frameworkPublicId: '' },
    },
  )

  if (initiative.frameworkPublicId) {
    try {
      await deleteImage(initiative.frameworkPublicId)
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

export const addProgram = asyncHandler(async (req, res) => {
  const { slug } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'Program name is required.' })
  }

  const programId = new ObjectId()
  await initiativesModel.updateOne(
    { slug },
    {
      $set: { title: initiativeTitles[slug], updatedAt: new Date() },
      $setOnInsert: { createdAt: new Date() },
      $push: { programs: { _id: programId, name, createdAt: new Date() } },
    },
    { upsert: true },
  )

  res.status(201).json({ program: { id: programId.toString(), name } })
})

export const updateProgram = asyncHandler(async (req, res) => {
  const { slug, programId } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }
  if (!ObjectId.isValid(programId)) {
    return res.status(400).json({ error: 'Invalid program id.' })
  }

  const name = String(req.body?.name || '').trim()
  if (!name) {
    return res.status(400).json({ error: 'Program name is required.' })
  }

  const result = await initiativesModel.updateOne(
    { slug, 'programs._id': new ObjectId(programId) },
    { $set: { 'programs.$.name': name, updatedAt: new Date() } },
  )
  if (result.matchedCount === 0) {
    return res.status(404).json({ error: 'Program not found.' })
  }

  res.json({ program: { id: programId, name } })
})

export const deleteProgram = asyncHandler(async (req, res) => {
  const { slug, programId } = req.params
  if (!isValidInitiativeSlug(slug)) {
    return res.status(404).json({ error: 'Initiative not found.' })
  }
  if (!ObjectId.isValid(programId)) {
    return res.status(400).json({ error: 'Invalid program id.' })
  }

  await initiativesModel.updateOne(
    { slug },
    { $pull: { programs: { _id: new ObjectId(programId) } } },
  )

  res.json({ ok: true })
})
