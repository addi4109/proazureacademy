import crypto from 'node:crypto'
import { ObjectId } from '../lib/objectId.js'
import { executiveTeamModel, publicMember } from '../models/executiveTeamModel.js'
import { deleteImage, uploadImage } from '../services/storageService.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { logServerError } from '../lib/redactedLogger.js'

export const listMembers = asyncHandler(async (req, res) => {
  const members = await executiveTeamModel
    .find({}, { projection: { name: 1, designation: 1, about: 1, imageUrl: 1, publicId: 1 } })
    .sort({ createdAt: 1 })
    .toArray()
  res.json({ members: members.map(publicMember) })
})

export const createMember = asyncHandler(async (req, res) => {
  const name = String(req.body?.name || '').trim()
  const designation = String(req.body?.designation || '').trim()
  const about = String(req.body?.about || '').trim()

  if (!name || !designation || !req.file) {
    return res.status(400).json({ error: 'Photo, name and designation are required.' })
  }

  const publicId = `member-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
  const uploaded = await uploadImage(req.file.buffer, publicId)
  const result = await executiveTeamModel.insertOne({
    name,
    designation,
    about,
    imageUrl: uploaded.secure_url,
    publicId: uploaded.public_id,
    createdAt: new Date(),
  })

  res.status(201).json({
    member: publicMember({
      _id: result.insertedId,
      name,
      designation,
      about,
      imageUrl: uploaded.secure_url,
    }),
  })
})

export const updateMember = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid member id.' })
  }

  const member = await executiveTeamModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!member) {
    return res.status(404).json({ error: 'Team member not found.' })
  }

  const name = String(req.body?.name || '').trim()
  const designation = String(req.body?.designation || '').trim()
  const about =
    req.body?.about === undefined ? String(member.about || '') : String(req.body.about || '').trim()
  if (!name || !designation) {
    return res.status(400).json({ error: 'Name and designation are required.' })
  }

  let imageUrl = member.imageUrl
  let publicId = member.publicId

  if (req.file) {
    const newPublicId = `member-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`
    const uploaded = await uploadImage(req.file.buffer, newPublicId)
    imageUrl = uploaded.secure_url
    publicId = uploaded.public_id
  }

  await executiveTeamModel.updateOne(
    { _id: member._id },
    { $set: { name, designation, about, imageUrl, publicId, updatedAt: new Date() } },
  )

  if (req.file && member.publicId) {
    try {
      await deleteImage(member.publicId)
    } catch (caughtError) {
      logServerError(
        'storage_delete_failed',
        {
          name: caughtError?.name,
          code: caughtError?.code,
          status: caughtError?.status,
          message: String(caughtError?.message || '').replace(/\?[^\s]*/g, ''),
        },
        req,
      )
    }
  }

  res.json({
    member: publicMember({ _id: member._id, name, designation, about, imageUrl }),
  })
})

export const deleteMember = asyncHandler(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ error: 'Invalid member id.' })
  }

  const member = await executiveTeamModel.findOne({ _id: new ObjectId(req.params.id) })
  if (!member) {
    return res.status(404).json({ error: 'Team member not found.' })
  }

  await executiveTeamModel.deleteOne({ _id: member._id })

  if (member.publicId) {
    try {
      await deleteImage(member.publicId)
    } catch (caughtError) {
      logServerError(
        'storage_delete_failed',
        {
          name: caughtError?.name,
          code: caughtError?.code,
          status: caughtError?.status,
          message: String(caughtError?.message || '').replace(/\?[^\s]*/g, ''),
        },
        req,
      )
    }
  }

  res.json({ ok: true })
})
