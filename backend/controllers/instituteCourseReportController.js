import { ObjectId } from 'mongodb'
import PDFDocument from 'pdfkit'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { coursesModel } from '../models/coursesModel.js'
import { courseAssignmentsModel } from '../models/courseAssignmentModel.js'
import { instituteProfilesModel } from '../models/instituteProfileModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { database } from '../mongo.js'
import { getAuthorizedInstitute, getAuthorizedInstituteApproval } from './registrationApprovalController.js'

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
  const logoBuffer = await fetchImageBuffer(profile?.logoUrl)
  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })

  const fileName = `${instituteName.replace(/[^a-zA-Z0-9._-]+/g, '_')}_${String(course.title || 'course').replace(/[^a-zA-Z0-9._-]+/g, '_')}_enrollment_report.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)

  const doc = new PDFDocument({ size: 'A4', margin: 50, bufferPages: true })
  doc.pipe(res)

  const pageWidth = doc.page.width
  const pageHeight = doc.page.height
  const margin = 50
  const contentWidth = pageWidth - margin * 2
  const gray = '#f5f5f5'
  const border = '#ccc'

  function footer() {
    const y = pageHeight - 30
    doc.save()
    doc.moveTo(margin, y - 8).lineTo(pageWidth - margin, y - 8).strokeColor(border).lineWidth(1).stroke()
    doc.fillColor('#666').font('Helvetica').fontSize(10).text('ProAzure Academy | Institute Course Report', margin, y, {
      width: contentWidth,
      align: 'center',
    })
    doc.fontSize(8).text(`Page ${doc.page.number}`, margin, y + 12, { width: contentWidth, align: 'center' })
    doc.restore()
  }

  function drawHeaderBlock(showLogo = true) {
    if (showLogo && logoBuffer) {
      try {
        doc.image(logoBuffer, (pageWidth - 65) / 2, 45, { fit: [65, 65], align: 'center', valign: 'center' })
      } catch {
        // ignore invalid image
      }
    }

    doc.fillColor('#222').font('Helvetica-Bold').fontSize(19).text(instituteName, margin, showLogo && logoBuffer ? 122 : 55, {
      width: contentWidth,
      align: 'center',
    })

    doc.font('Helvetica').fontSize(11).text(instituteAddress, margin, doc.y + 4, { width: contentWidth, align: 'center' })
    doc.fontSize(10).text(`Email: ${instituteEmail} | Contact: ${institutePhone}`, margin, doc.y + 2, {
      width: contentWidth,
      align: 'center',
    })

    doc.moveTo(margin, doc.y + 12).lineTo(pageWidth - margin, doc.y + 12).strokeColor('#333').lineWidth(2).stroke()
  }

  // Page 1
  drawHeaderBlock(true)

  doc.moveDown(2)
  doc.fillColor('#222').font('Helvetica-Bold').fontSize(16).text('COURSE ENROLLMENT REPORT', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })

  // Course information
  doc.moveDown(1.6)
  doc.font('Helvetica-Bold').fontSize(13).text('Course Information', margin, doc.y)
  doc.moveDown(0.6)

  const infoRows = [
    ['Course Name', course.title || 'Course'],
    ['Start Date', assignment?.startDate || '—'],
    ['End Date', assignment?.endDate || '—'],
    ['Report Generated', generatedDate],
  ]

  let tableY = doc.y
  infoRows.forEach(([label, value]) => {
    doc.save()
    doc.rect(margin, tableY, contentWidth * 0.32, 28).fill(gray)
    doc.rect(margin + contentWidth * 0.32, tableY, contentWidth * 0.68, 28).fill('#ffffff')
    doc.rect(margin, tableY, contentWidth, 28).stroke(border)
    doc.fillColor('#222').font('Helvetica-Bold').fontSize(10).text(label, margin + 9, tableY + 9, { width: contentWidth * 0.32 - 18 })
    doc.font('Helvetica').text(String(value), margin + contentWidth * 0.32 + 9, tableY + 9, { width: contentWidth * 0.68 - 18 })
    doc.restore()
    tableY += 28
  })

  // Student summary
  doc.y = tableY + 18
  doc.font('Helvetica-Bold').fontSize(13).text('Student Summary', margin, doc.y)
  doc.moveDown(0.8)

  const cardGap = 12
  const cardWidth = (contentWidth - cardGap * 2) / 3
  const cardHeight = 78
  const cardY = doc.y
  const cards = [
    { label: 'Total Students', value: totalStudents },
    { label: 'Enrolled Students', value: enrolledStudents },
    { label: 'Not Enrolled', value: notEnrolledStudents },
  ]

  cards.forEach((card, index) => {
    const x = margin + index * (cardWidth + cardGap)
    doc.save()
    doc.rect(x, cardY, cardWidth, cardHeight).stroke(border)
    doc.fillColor('#222').font('Helvetica-Bold').fontSize(23).text(String(card.value), x, cardY + 14, {
      width: cardWidth,
      align: 'center',
    })
    doc.font('Helvetica').fontSize(11).text(card.label, x, cardY + 46, { width: cardWidth, align: 'center' })
    doc.restore()
  })

  doc.y = cardY + cardHeight + 24
  doc.fillColor('#666').font('Helvetica').fontSize(10).text('ProAzure Academy | Institute Course Report', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })

  footer()

  // Page 2
  doc.addPage()
  drawHeaderBlock(false)

  doc.moveDown(1.2)
  doc.fillColor('#222').font('Helvetica').fontSize(11).text('Student Enrollment Details', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })

  doc.moveDown(1.2)
  doc.font('Helvetica-Bold').fontSize(13).text(`Course: ${course.title || 'Course'}`, margin, doc.y)
  doc.moveDown(0.8)

  const colWidths = [contentWidth * 0.12, contentWidth * 0.58, contentWidth * 0.3]
  const headerHeight = 30
  let rowY = doc.y

  function drawTableHeader(yPos) {
    doc.save()
    doc.rect(margin, yPos, colWidths[0], headerHeight).fill(gray)
    doc.rect(margin + colWidths[0], yPos, colWidths[1], headerHeight).fill(gray)
    doc.rect(margin + colWidths[0] + colWidths[1], yPos, colWidths[2], headerHeight).fill(gray)
    doc.rect(margin, yPos, contentWidth, headerHeight).stroke(border)
    doc.fillColor('#222').font('Helvetica-Bold').fontSize(11)
    doc.text('Sr. No.', margin + 9, yPos + 9, { width: colWidths[0] - 18, align: 'center' })
    doc.text('Student Name', margin + colWidths[0] + 9, yPos + 9, { width: colWidths[1] - 18, align: 'left' })
    doc.text('Enrollment Status', margin + colWidths[0] + colWidths[1] + 9, yPos + 9, { width: colWidths[2] - 18, align: 'center' })
    doc.restore()
  }

  drawTableHeader(rowY)
  rowY += headerHeight

  const rowHeight = 30
  rows.forEach((row) => {
    if (rowY + rowHeight > pageHeight - 60) {
      footer()
      doc.addPage()
      drawHeaderBlock(false)
      doc.moveDown(1.2)
      doc.font('Helvetica-Bold').fontSize(13).text(`Course: ${course.title || 'Course'} (continued)`, margin, doc.y)
      doc.moveDown(0.8)
      rowY = doc.y
      drawTableHeader(rowY)
      rowY += headerHeight
    }

    doc.save()
    doc.rect(margin, rowY, colWidths[0], rowHeight).stroke(border)
    doc.rect(margin + colWidths[0], rowY, colWidths[1], rowHeight).stroke(border)
    doc.rect(margin + colWidths[0] + colWidths[1], rowY, colWidths[2], rowHeight).stroke(border)
    doc.fillColor('#222').font('Helvetica').fontSize(11)
    doc.text(String(row.serial), margin + 9, rowY + 9, { width: colWidths[0] - 18, align: 'center' })
    doc.text(row.name, margin + colWidths[0] + 9, rowY + 9, { width: colWidths[1] - 18, align: 'left' })
    doc.font('Helvetica-Bold').text(row.status, margin + colWidths[0] + colWidths[1] + 9, rowY + 9, { width: colWidths[2] - 18, align: 'center' })
    doc.restore()
    rowY += rowHeight
  })

  if (rows.length === 0) {
    doc.save()
    doc.rect(margin, rowY, contentWidth, 30).stroke(border)
    doc.fillColor('#666').font('Helvetica').fontSize(11).text('No students found for this institute.', margin + 9, rowY + 9, {
      width: contentWidth - 18,
      align: 'center',
    })
    doc.restore()
  }

  doc.y = rowY + 24
  doc.fillColor('#666').font('Helvetica').fontSize(10).text('ProAzure Academy | Institute Course Report', margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })

  footer()
  doc.end()
})
