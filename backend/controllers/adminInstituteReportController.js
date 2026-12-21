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
import { findInstituteByIdentifier } from '../services/instituteIdService.js'
import { fetchObjectFromS3 } from '../services/s3StorageService.js'

const enrollments = database.collection('learningEnrollments')

const ROLE_MODES = {
  student: {
    assignmentRole: 'Student',
    approvalRoles: ['Student', 'student', 'learner', 'learners'],
    label: 'Students',
    title: 'Student Enrollment Report',
  },
  faculty: {
    assignmentRole: 'Faculty',
    approvalRoles: ['Faculty', 'faculty', 'Collaborators', 'collaborators'],
    label: 'Faculty',
    title: 'Faculty Enrollment Report',
  },
  fdp: {
    assignmentRole: 'Faculty',
    approvalRoles: ['Faculty', 'faculty', 'Collaborators', 'collaborators'],
    label: 'Faculty Development Programs',
    title: 'Faculty Development Program Report',
  },
}

function normalizeText(value) {
  return String(value || '').trim()
}

function normalizeRoleMode(value) {
  const role = normalizeText(value).toLowerCase()
  return Object.prototype.hasOwnProperty.call(ROLE_MODES, role) ? role : ''
}

function instituteIdValues(value) {
  const id = normalizeText(value)
  const values = id ? [id] : []
  if (id && ObjectId.isValid(id)) values.push(new ObjectId(id))
  return values
}

function normalizeCompletedChapters(values) {
  if (!Array.isArray(values)) return []
  return [
    ...new Set(values.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value >= 0)),
  ]
}

function courseChapterCount(course) {
  const detailCount = Array.isArray(course?.chapterDetails) ? course.chapterDetails.length : 0
  const total = Number(course?.chapters)
  if (detailCount > 0) return detailCount
  return Number.isFinite(total) && total > 0 ? total : 0
}

function accountIdsFor(approval) {
  const ids = []
  if (approval.firebaseUid) ids.push(`uid:${normalizeText(approval.firebaseUid)}`)
  if (approval.email) ids.push(`email:${normalizeText(approval.email).toLowerCase()}`)
  return ids
}

async function buildInstituteReport(instituteId, roleMode) {
  const mode = ROLE_MODES[roleMode]
  if (!mode) return null

  const institute = await findInstituteByIdentifier(instituteId)
  if (!institute) return null

  const code = normalizeText(institute.instituteId)
  const idValues = instituteIdValues(code)
  const [assignments, approvals] = await Promise.all([
    courseAssignmentsModel
      .find({ instituteId: { $in: idValues }, role: mode.assignmentRole })
      .toArray(),
    registrationApprovalModel
      .find({
        role: { $in: mode.approvalRoles },
        instituteId: { $in: idValues },
        lifecycleStatus: { $ne: 'pending_deletion' },
      })
      .sort({ createdAt: 1 })
      .toArray(),
  ])

  const courseIds = [...new Set(assignments.map((assignment) => String(assignment.courseId)))].filter(
    (id) => ObjectId.isValid(id),
  )
  const courses = courseIds.length
    ? await coursesModel
        .find({ _id: { $in: courseIds.map((id) => new ObjectId(id)) } })
        .toArray()
    : []

  const includeCourse = (course) => {
    const isFdp = course.programType === 'faculty-program'
    if (roleMode === 'fdp') return isFdp
    if (roleMode === 'faculty') return !isFdp
    return true
  }

  const enrollmentRows = courseIds.length
    ? await enrollments.find({ courseId: { $in: courseIds } }).toArray()
    : []
  const enrollmentByCourse = new Map()
  enrollmentRows.forEach((enrollment) => {
    const key = String(enrollment.courseId || '')
    if (!enrollmentByCourse.has(key)) enrollmentByCourse.set(key, new Map())
    enrollmentByCourse.get(key).set(String(enrollment.accountId || ''), enrollment)
  })

  const assignmentByCourse = new Map(
    assignments.map((assignment) => [String(assignment.courseId), assignment]),
  )

  const courseRows = courses
    .filter(includeCourse)
    .map((course) => {
      const key = String(course._id)
      const courseEnrollments = enrollmentByCourse.get(key) || new Map()
      const assignment = assignmentByCourse.get(key)
      const chapterCount = courseChapterCount(course)

      const participants = approvals.map((approval) => {
        const enrollment = accountIdsFor(approval)
          .map((accountId) => courseEnrollments.get(accountId))
          .find(Boolean)

        let status = 'Not Enrolled'
        if (enrollment) {
          const completed = normalizeCompletedChapters(enrollment.completedChapters)
          status = chapterCount > 0 && completed.length >= chapterCount ? 'Completed' : 'Not Completed'
        }

        return {
          name: normalizeText(approval.name) || normalizeText(approval.email) || 'Participant',
          email: normalizeText(approval.email),
          status,
        }
      })

      const enrolled = participants.filter((row) => row.status !== 'Not Enrolled').length
      const completed = participants.filter((row) => row.status === 'Completed').length

      return {
        id: key,
        title: normalizeText(course.title) || 'Course',
        programType: course.programType || 'course',
        startDate: normalizeText(assignment?.startDate),
        endDate: normalizeText(assignment?.endDate),
        assigned: participants.length,
        enrolled,
        completed,
        notEnrolled: participants.length - enrolled,
        participants,
      }
    })
    .sort((first, second) => first.title.localeCompare(second.title))

  const totals = courseRows.reduce(
    (accumulator, row) => ({
      courses: accumulator.courses + 1,
      assigned: accumulator.assigned + row.assigned,
      enrolled: accumulator.enrolled + row.enrolled,
      completed: accumulator.completed + row.completed,
      notEnrolled: accumulator.notEnrolled + row.notEnrolled,
    }),
    { courses: 0, assigned: 0, enrolled: 0, completed: 0, notEnrolled: 0 },
  )

  return {
    institute: {
      id: code,
      name: normalizeText(institute.instituteName) || 'Institute',
    },
    role: roleMode,
    roleLabel: mode.label,
    title: mode.title,
    totals,
    courses: courseRows,
  }
}

export const listAdminInstituteReports = asyncHandler(async (req, res) => {
  const instituteId = normalizeText(req.query?.instituteId)
  const role = normalizeRoleMode(req.query?.role)

  if (!instituteId) return res.status(400).json({ error: 'Select an institute.' })
  if (!role) return res.status(400).json({ error: 'Select a role.' })

  const report = await buildInstituteReport(instituteId, role)
  if (!report) return res.status(404).json({ error: 'Institute not found.' })

  res.json(report)
})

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

async function findProfileForInstitute(code, instituteName) {
  const baseFilter = { hiddenFromProfiles: { $ne: true } }
  if (code) {
    const profile = await instituteProfilesModel.findOne({
      ...baseFilter,
      $or: [{ accountInstituteId: code }, { instituteId: code }],
    })
    if (profile) return profile
  }
  if (instituteName) {
    return instituteProfilesModel.findOne({ ...baseFilter, instituteName })
  }
  return null
}

export const downloadAdminInstituteReport = asyncHandler(async (req, res) => {
  const instituteId = normalizeText(req.query?.instituteId)
  const role = normalizeRoleMode(req.query?.role)
  const courseId = normalizeText(req.query?.courseId)

  if (!instituteId) return res.status(400).json({ error: 'Select an institute.' })
  if (!role) return res.status(400).json({ error: 'Select a role.' })
  if (!ObjectId.isValid(courseId)) return res.status(400).json({ error: 'Select a valid course.' })

  const report = await buildInstituteReport(instituteId, role)
  if (!report) return res.status(404).json({ error: 'Institute not found.' })

  const course = report.courses.find((row) => row.id === courseId)
  if (!course) {
    return res.status(404).json({ error: 'This course is not assigned to the selected institute and role.' })
  }

  const profile = await findProfileForInstitute(report.institute.id, report.institute.name)
  const instituteName = String(profile?.instituteName || report.institute.name || 'Institute').toUpperCase()
  const instituteAddress = String(profile?.location || '—')
  const instituteEmail = String(profile?.accountEmail || '—')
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
  const safeName = (value) => String(value || 'report').replace(/[^a-zA-Z0-9._-]+/g, '_')
  const fileName = `${safeName(report.institute.name)}_${safeName(course.title)}_${role}_report.pdf`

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

  doc.fillColor(primary).font('Helvetica-Bold').fontSize(18).text(report.title.toUpperCase(), margin, doc.y, {
    width: contentWidth,
    align: 'center',
  })
  doc.moveDown(1.2)

  // Course information
  sectionTitle('Course Information')
  const infoRows = [
    ['Course Name', course.title || 'Course'],
    ['Role', report.roleLabel],
    ['Start Date', course.startDate || '—'],
    ['End Date', course.endDate || '—'],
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

  // Participant summary
  doc.y = tableY + 18
  sectionTitle('Participant Summary')
  const cardGap = 12
  const cardWidth = (contentWidth - cardGap * 3) / 4
  const cardHeight = 74
  const cardY = doc.y
  const cards = [
    { label: 'Assigned', value: course.assigned, color: primary },
    { label: 'Enrolled', value: course.enrolled, color: accent },
    { label: 'Completed', value: course.completed, color: '#16a34a' },
    { label: 'Not Enrolled', value: course.notEnrolled, color: '#ef4444' },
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

  // Participant details always start on a new page
  footer(pageNumber)
  doc.addPage()
  pageNumber += 1
  drawHeaderBlock()

  doc.fillColor(text).font('Helvetica-Bold').fontSize(12).text(`Course: ${course.title || 'Course'}`, margin, doc.y)
  doc.moveDown(0.6)

  const colWidths = [contentWidth * 0.1, contentWidth * 0.34, contentWidth * 0.32, contentWidth * 0.24]
  const headerHeight = 28
  let rowY = doc.y

  function drawTableHeader(yPos) {
    doc.save()
    let x = margin
    colWidths.forEach((width) => {
      doc.rect(x, yPos, width, headerHeight).fill(primary)
      x += width
    })
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10)
    doc.text('Sr. No.', margin + 6, yPos + 8, { width: colWidths[0] - 12, align: 'center' })
    doc.text('Name', margin + colWidths[0] + 8, yPos + 8, { width: colWidths[1] - 16, align: 'left' })
    doc.text('Email', margin + colWidths[0] + colWidths[1] + 8, yPos + 8, { width: colWidths[2] - 16, align: 'left' })
    doc.text('Status', margin + colWidths[0] + colWidths[1] + colWidths[2] + 6, yPos + 8, { width: colWidths[3] - 12, align: 'center' })
    doc.restore()
  }

  drawTableHeader(rowY)
  rowY += headerHeight

  const rowHeight = 26
  course.participants.forEach((participant, index) => {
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
      participant.status === 'Completed' ? '#16a34a' : participant.status === 'Not Completed' ? '#d97706' : '#64748b'
    doc.save()
    let x = margin
    colWidths.forEach((width) => {
      doc.rect(x, rowY, width, rowHeight).stroke(border)
      x += width
    })
    if (index % 2 === 1) {
      doc.rect(margin, rowY, contentWidth, rowHeight).fillOpacity(0.06).fill(light)
      doc.fillOpacity(1)
    }
    doc.fillColor(text).font('Helvetica').fontSize(10)
    doc.text(String(index + 1), margin + 6, rowY + 8, { width: colWidths[0] - 12, align: 'center' })
    doc.text(participant.name, margin + colWidths[0] + 8, rowY + 8, { width: colWidths[1] - 16, align: 'left' })
    doc.text(participant.email || '—', margin + colWidths[0] + colWidths[1] + 8, rowY + 8, { width: colWidths[2] - 16, align: 'left' })
    doc.fillColor(statusColor).font('Helvetica-Bold').text(participant.status, margin + colWidths[0] + colWidths[1] + colWidths[2] + 6, rowY + 8, { width: colWidths[3] - 12, align: 'center' })
    doc.restore()
    rowY += rowHeight
  })

  if (!course.participants.length) {
    doc.save()
    doc.rect(margin, rowY, contentWidth, 28).stroke(border)
    doc.fillColor(muted).font('Helvetica').fontSize(10).text('No participants found for this course.', margin + 10, rowY + 8, {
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
