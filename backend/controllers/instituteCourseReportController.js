import { ObjectId } from '../lib/objectId.js'
import fs from 'node:fs'
import path from 'node:path'
import PDFDocument from 'pdfkit'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { coursesModel } from '../models/coursesModel.js'
import { courseAssignmentsModel } from '../models/courseAssignmentModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { database } from '../database.js'
import { getAuthorizedInstitute, getAuthorizedInstituteApproval } from './registrationApprovalController.js'
import { fetchObjectFromS3 } from '../services/s3StorageService.js'

const enrollments = database.collection('learningEnrollments')

const roleValues = (value) => {
  const role = String(value || '').trim().toLowerCase()
  if (role === 'student' || role === 'learner' || role === 'learners') return ['Student', 'student', 'learner', 'learners']
  return [String(value || '').trim()]
}

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeCompletedChapters(values) {
  if (!Array.isArray(values)) return []
  return [...new Set(values.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value >= 0))]
}

function courseChapterCount(course) {
  const detailCount = Array.isArray(course?.chapterDetails) ? course.chapterDetails.length : 0
  const chapterTotal = Number(course?.chapters)
  if (detailCount > 0) return detailCount
  return Number.isFinite(chapterTotal) && chapterTotal > 0 ? chapterTotal : 0
}

function instituteIdValues(value) {
  const id = normalizeText(value)
  const values = id ? [id] : []
  if (id && ObjectId.isValid(id)) values.push(new ObjectId(id))
  return values
}

async function getMyInstituteProfile(req) {
  const approval = await getAuthorizedInstituteApproval(req)
  if (!approval) return null

  const baseFilter = { hiddenFromProfiles: { $ne: true } }
  const approvalInstituteId = String(approval.instituteId || '')
  let profile = null

  if (approvalInstituteId) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, accountInstituteId: approvalInstituteId })
  }

  const email = normalizeText(req.firebaseUser?.email).toLowerCase()
  if (!profile && email) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, accountEmail: email })
  }

  if (!profile && approval.instituteName) {
    profile = await instituteProfilesModel.findOne({ ...baseFilter, instituteName: normalizeText(approval.instituteName) })
  }

  return profile
}

async function fetchImageBuffer(url) {
  if (!url) return null
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const arrayBuffer = await response.arrayBuffer()
    return Buffer.from(arrayBuffer)
  } catch {
    return null
  }
}

export const generateInstituteCourseReport = asyncHandler(async (req, res) => {
  const instituteId = await getAuthorizedInstitute(req)
  if (!instituteId) {
    return res.status(403).json({ error: 'Your institute account is not approved to generate reports.' })
  }

  const courseId = normalizeText(req.query?.courseId)
  if (!ObjectId.isValid(courseId)) {
    return res.status(400).json({ error: 'Please select a valid course.' })
  }

  const [profile, course, students, courseEnrollments, assignment] = await Promise.all([
    getMyInstituteProfile(req),
    coursesModel.findOne({ _id: new ObjectId(courseId) }),
    registrationApprovalModel
      .find({
        role: { $in: roleValues('Student') },
        instituteId: { $in: instituteIdValues(instituteId) },
        lifecycleStatus: { $ne: 'pending_deletion' },
      })
      .sort({ createdAt: 1 })
      .toArray(),
    enrollments.find({ courseId }).toArray(),
    courseAssignmentsModel.findOne({
      courseId: new ObjectId(courseId),
      instituteId: { $in: instituteIdValues(instituteId) },
    }),
  ])

  if (!course) {
    return res.status(404).json({ error: 'Course not found.' })
  }

  const chapterCount = courseChapterCount(course)
  const enrollmentByAccount = new Map()
  for (const enrollment of courseEnrollments) {
    enrollmentByAccount.set(String(enrollment.accountId || ''), enrollment)
  }

  const rows = students.map((student, index) => {
    const possibleAccountIds = []
    if (student.firebaseUid) possibleAccountIds.push(`uid:${String(student.firebaseUid).trim()}`)
    if (student.email) possibleAccountIds.push(`email:${String(student.email).trim().toLowerCase()}`)

    const enrollment = possibleAccountIds
      .map((accountId) => enrollmentByAccount.get(accountId))
      .find(Boolean)

    let status = 'Not Enrolled'
    if (enrollment) {
      const completed = normalizeCompletedChapters(enrollment.completedChapters)
      if (chapterCount > 0 && completed.length >= chapterCount) {
        status = 'Completed'
      } else {
        status = 'Not Completed'
      }
    }

    return {
      serial: index + 1,
      name: String(student.name || student.email || 'Student'),
      status,
    }
  })

  const totalStudents = rows.length
  const enrolledStudents = rows.filter((row) => row.status !== 'Not Enrolled').length
  const notEnrolledStudents = totalStudents - enrolledStudents

  const instituteName = String(profile?.instituteName || 'Institute').toUpperCase()
  const instituteAddress = String(profile?.location || '—')
  const instituteEmail = String(profile?.accountEmail || '—')
  const institutePhone = '—'
  let logoBuffer = null
  if (profile?.publicId) {
    try {
      logoBuffer = await fetchObjectFromS3(profile.publicId)
    } catch {
      logoBuffer = null
    }
  } else {
    const logoUrl = String(profile?.logoUrl || '')
    if (logoUrl.startsWith('/api/images/')) {
      try {
        logoBuffer = await fetchObjectFromS3(logoUrl.slice('/api/images/'.length))
      } catch {
        logoBuffer = null
      }
    } else {
      logoBuffer = await fetchImageBuffer(logoUrl)
    }
  }
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const fileName = `${instituteName.replace(/[^a-zA-Z0-9._-]+/g, '_')}_${String(course.title || 'course').replace(/[^a-zA-Z0-9._-]+/g, '_')}_enrollment_report.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)

  let proazureLogoBuffer = null
  try {
    proazureLogoBuffer = fs.readFileSync(path.resolve(process.cwd(), 'assets', 'proazure-logo.png'))
  } catch {
    proazureLogoBuffer = null
  }

  const doc = new PDFDocument({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 }, bufferPages: true })
  doc.pipe(res)

  const pageWidth = doc.page.width
  const pageHeight = doc.page.height
  const margin = 40
  const contentWidth = pageWidth - margin * 2
  const primary = '#1e3a8a'
  const accent = '#0ea5e9'
  const light = '#f1f5f9'
  const border = '#cbd5e1'
  const text = '#1f2937'
  const muted = '#64748b'

  let pageNumber = 1
  function footer(num = pageNumber) {
    const y = pageHeight - 28
    doc.save()
    doc.moveTo(margin, y - 6).lineTo(pageWidth - margin, y - 6).strokeColor(border).lineWidth(0.8).stroke()
    doc.fillColor(muted).font('Helvetica').fontSize(9).text('ProAzure Academy  |  Institute Course Report', margin, y, {
      width: contentWidth,
      align: 'center',
    })
    doc.fontSize(8).text(`Page ${num}`, margin, y + 11, { width: contentWidth, align: 'center' })
    doc.restore()
  }

  function drawHeaderBlock() {
    doc.save()
    doc.rect(18, 18, pageWidth - 36, pageHeight - 36).strokeColor(border).lineWidth(1).stroke()
    doc.restore()

    const headerTop = 36
    const logoSize = 54
    const logoY = headerTop

    // Left: ProAzure Academy logo
    if (proazureLogoBuffer) {
      try {
        doc.image(proazureLogoBuffer, margin, logoY, { fit: [logoSize, logoSize], align: 'left', valign: 'center' })
      } catch {
        // ignore
      }
    }

    // Right: institute logo
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, pageWidth - margin - logoSize, logoY, { fit: [logoSize, logoSize], align: 'right', valign: 'center' })
      } catch {
        // ignore
      }
    }

    // Center text between logos
    const centerWidth = contentWidth - logoSize * 2 - 24
    const centerX = margin + logoSize + 12
    doc.fillColor(primary).font('Helvetica-Bold').fontSize(16).text('ProAzure Academy', centerX, headerTop + 6, {
      width: centerWidth,
      align: 'center',
    })
    doc.fillColor(text).font('Helvetica-Bold').fontSize(13).text(instituteName, centerX, doc.y + 2, {
      width: centerWidth,
      align: 'center',
    })
    doc.fillColor(muted).font('Helvetica').fontSize(9).text('Course Enrollment Report', centerX, doc.y + 2, {
      width: centerWidth,
      align: 'center',
    })

    const dividerY = headerTop + logoSize + 10
    doc.moveTo(margin, dividerY).lineTo(pageWidth - margin, dividerY).strokeColor(primary).lineWidth(2).stroke()
    doc.moveTo(margin, dividerY + 4).lineTo(pageWidth - margin, dividerY + 4).strokeColor(accent).lineWidth(1).stroke()

    // Institute contact strip
    let infoY = dividerY + 12
    doc.fillColor(muted).font('Helvetica').fontSize(9)
    doc.text(`Address: ${instituteAddress}`, margin, infoY, { width: contentWidth, align: 'center' })
    infoY = doc.y + 2
    doc.text(`Email: ${instituteEmail}`, margin, infoY, { width: contentWidth, align: 'center' })

    doc.y = doc.y + 10
    doc.moveTo(margin, doc.y).lineTo(pageWidth - margin, doc.y).strokeColor(border).lineWidth(0.6).stroke()
    doc.y += 14
  }

  function sectionTitle(title) {
    doc.fillColor(primary).font('Helvetica-Bold').fontSize(12).text(title, margin, doc.y)
    doc.moveDown(0.4)
  }

  // Page 1
  drawHeaderBlock()

  doc.fillColor(primary).font('Helvetica-Bold').fontSize(18).text('COURSE ENROLLMENT REPORT', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })
  doc.moveDown(1.2)

  // Course information
  sectionTitle('Course Information')
  const infoRows = [
    ['Course Name', course.title || 'Course'],
    ['Start Date', assignment?.startDate || '—'],
    ['End Date', assignment?.endDate || '—'],
    ['Report Generated', generatedDate],
  ]
  const infoLabelWidth = contentWidth * 0.3
  const infoValueWidth = contentWidth * 0.7
  let tableY = doc.y
  infoRows.forEach(([label, value], index) => {
    doc.save()
    doc.rect(margin, tableY, infoLabelWidth, 26).fill(index % 2 === 0 ? light : '#ffffff')
    doc.rect(margin + infoLabelWidth, tableY, infoValueWidth, 26).fill('#ffffff')
    doc.rect(margin, tableY, contentWidth, 26).stroke(border)
    doc.fillColor(text).font('Helvetica-Bold').fontSize(10).text(label, margin + 10, tableY + 8, { width: infoLabelWidth - 20 })
    doc.font('Helvetica').text(String(value), margin + infoLabelWidth + 10, tableY + 8, { width: infoValueWidth - 20 })
    doc.restore()
    tableY += 26
  })

  // Student summary
  doc.y = tableY + 18
  sectionTitle('Student Summary')
  const cardGap = 12
  const cardWidth = (contentWidth - cardGap * 2) / 3
  const cardHeight = 74
  const cardY = doc.y
  const cards = [
    { label: 'Total Students', value: totalStudents, color: primary },
    { label: 'Enrolled Students', value: enrolledStudents, color: accent },
    { label: 'Not Enrolled', value: notEnrolledStudents, color: '#ef4444' },
  ]
  cards.forEach((card, index) => {
    const x = margin + index * (cardWidth + cardGap)
    doc.save()
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 8).fill('#ffffff')
    doc.roundedRect(x, cardY, cardWidth, cardHeight, 8).stroke(border)
    doc.rect(x, cardY, cardWidth, 6).fill(card.color)
    doc.fillColor(text).font('Helvetica-Bold').fontSize(24).text(String(card.value), x, cardY + 16, {
      width: cardWidth,
      align: 'center',
    })
    doc.fillColor(muted).font('Helvetica').fontSize(10).text(card.label, x, cardY + 50, { width: cardWidth, align: 'center' })
    doc.restore()
  })

  doc.y = cardY + cardHeight + 16
  doc.fillColor(muted).font('Helvetica').fontSize(9).text('Generated by ProAzure Academy  |  Institute Course Report', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })

  // Student details always start on a new page
  footer(pageNumber)
  doc.addPage()
  pageNumber += 1
  drawHeaderBlock()

  doc.font('Helvetica-Bold').fontSize(12).text(`Course: ${course.title || 'Course'}`, margin, doc.y)
  doc.moveDown(0.6)

  const colWidths = [contentWidth * 0.1, contentWidth * 0.6, contentWidth * 0.3]
  const headerHeight = 28
  let rowY = doc.y

  function drawTableHeader(yPos) {
    doc.save()
    doc.rect(margin, yPos, colWidths[0], headerHeight).fill(primary)
    doc.rect(margin + colWidths[0], yPos, colWidths[1], headerHeight).fill(primary)
    doc.rect(margin + colWidths[0] + colWidths[1], yPos, colWidths[2], headerHeight).fill(primary)
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10)
    doc.text('Sr. No.', margin + 6, yPos + 8, { width: colWidths[0] - 12, align: 'center' })
    doc.text('Student Name', margin + colWidths[0] + 8, yPos + 8, { width: colWidths[1] - 16, align: 'left' })
    doc.text('Enrollment Status', margin + colWidths[0] + colWidths[1] + 6, yPos + 8, { width: colWidths[2] - 12, align: 'center' })
    doc.restore()
  }

  drawTableHeader(rowY)
  rowY += headerHeight

  const rowHeight = 26
  rows.forEach((row) => {
    if (rowY + rowHeight > pageHeight - 50) {
      footer(pageNumber)
      doc.addPage()
      pageNumber += 1
      drawHeaderBlock()
      doc.fillColor(text).font('Helvetica-Bold').fontSize(12).text(`Course: ${course.title || 'Course'} (continued)`, margin, doc.y)
      doc.moveDown(0.6)
      rowY = doc.y
      drawTableHeader(rowY)
      rowY += headerHeight
    }

    const statusColor =
      row.status === 'Completed' ? '#16a34a' : row.status === 'Not Completed' ? '#d97706' : '#64748b'
    doc.save()
    doc.rect(margin, rowY, colWidths[0], rowHeight).stroke(border)
    doc.rect(margin + colWidths[0], rowY, colWidths[1], rowHeight).stroke(border)
    doc.rect(margin + colWidths[0] + colWidths[1], rowY, colWidths[2], rowHeight).stroke(border)
    if (row.serial % 2 === 0) {
      doc.rect(margin, rowY, contentWidth, rowHeight).fillOpacity(0.06).fill(light)
      doc.fillOpacity(1)
    }
    doc.fillColor(text).font('Helvetica').fontSize(10)
    doc.text(String(row.serial), margin + 6, rowY + 8, { width: colWidths[0] - 12, align: 'center' })
    doc.text(row.name, margin + colWidths[0] + 8, rowY + 8, { width: colWidths[1] - 16, align: 'left' })
    doc.fillColor(statusColor).font('Helvetica-Bold').text(row.status, margin + colWidths[0] + colWidths[1] + 6, rowY + 8, { width: colWidths[2] - 12, align: 'center' })
    doc.restore()
    rowY += rowHeight
  })

  if (rows.length === 0) {
    doc.save()
    doc.rect(margin, rowY, contentWidth, 28).stroke(border)
    doc.fillColor(muted).font('Helvetica').fontSize(10).text('No students found for this institute.', margin + 10, rowY + 8, {
      width: contentWidth - 20,
      align: 'center',
    })
    doc.restore()
    rowY += 28
  }

  doc.y = rowY + 12
  footer(pageNumber)
  doc.end()
})
