import { ObjectId } from 'mongodb'
import PDFDocument from 'pdfkit'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { coursesModel } from '../models/coursesModel.js'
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

  const [profile, course, students, courseEnrollments] = await Promise.all([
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

  const instituteName = String(profile?.instituteName || 'Institute')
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
  const primary = '#1e3a8a'
  const secondary = '#0f172a'
  const muted = '#64748b'

  function drawHeader(title, subtitle) {
    doc.save()
    doc.rect(0, 0, pageWidth, 78).fill(primary)
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(18).text('ProAzure Academy', margin, 18, { width: contentWidth })
    doc.font('Helvetica').fontSize(10).text('Institute Course Enrollment Report', margin, 42, { width: contentWidth })
    doc.fontSize(9).text(title, margin, 58, { width: contentWidth })
    if (subtitle) {
      doc.fontSize(8).text(subtitle, margin, 58, { width: contentWidth, align: 'right' })
    }
    doc.restore()
  }

  function drawFooter() {
    const y = pageHeight - 34
    doc.save()
    doc.moveTo(margin, y - 8).lineTo(pageWidth - margin, y - 8).strokeColor('#dbe3f0').lineWidth(1).stroke()
    doc.fillColor(muted).font('Helvetica').fontSize(8)
    doc.text('ProAzure Academy  |  Confidential Institute Report', margin, y, { width: contentWidth / 2, align: 'left' })
    doc.text(`Page ${doc.page.number}`, margin, y, { width: contentWidth, align: 'right' })
    doc.restore()
  }

  function drawInfoRow(label, value, x, y, width) {
    doc.save()
    doc.fillColor(muted).font('Helvetica-Bold').fontSize(8.5).text(label, x, y, { width })
    doc.fillColor(secondary).font('Helvetica').fontSize(9.5).text(value || '—', x, y + 11, { width })
    doc.restore()
  }

  // Page 1
  drawHeader('Institute Summary', generatedDate)
  let y = 98

  // Institute identity block
  doc.save()
  doc.roundedRect(margin, y, contentWidth, 118).fillAndStroke('#f8fafc', '#e2e8f0')
  doc.restore()

  if (logoBuffer) {
    try {
      doc.save()
      doc.roundedRect(margin + 12, y + 12, 88, 88).clip()
      doc.image(logoBuffer, margin + 12, y + 12, { fit: [88, 88], align: 'center', valign: 'center' })
      doc.restore()
    } catch {
      // ignore invalid image
    }
  }

  const nameX = logoBuffer ? margin + 118 : margin + 16
  doc.fillColor(secondary).font('Helvetica-Bold').fontSize(16).text(instituteName, nameX, y + 16, { width: contentWidth - (nameX - margin) - 16 })
  doc.fillColor(primary).font('Helvetica').fontSize(10).text(profile?.instituteType || 'Institute', nameX, y + 40, { width: contentWidth - (nameX - margin) - 16 })

  const infoY = y + 62
  const colWidth = (contentWidth - (logoBuffer ? 118 : 16)) / 2
  const infoItems = [
    ['Institute Code', profile?.instituteCode || '—'],
    ['Established Year', profile?.establishedYear || '—'],
    ['Affiliated University / Board', profile?.affiliatedUniversityBoard || '—'],
    ['Location / Address', profile?.location || '—'],
    ['Email', profile?.accountEmail || '—'],
    ['Departments', profile?.departments || '—'],
  ]

  let leftY = infoY
  let rightY = infoY
  infoItems.forEach((item, index) => {
    const x = index % 2 === 0 ? nameX : nameX + colWidth
    const currentY = index % 2 === 0 ? leftY : rightY
    drawInfoRow(item[0], item[1], x, currentY, colWidth - 12)
    if (index % 2 === 0) leftY += 34
    else rightY += 34
  })

  y += 136

  // Course information panel
  doc.save()
  doc.roundedRect(margin, y, contentWidth, 72).fillAndStroke('#eef4ff', '#c7d8f8')
  doc.restore()
  doc.fillColor(primary).font('Helvetica-Bold').fontSize(12).text('Assigned Course', margin + 16, y + 14, { width: contentWidth - 32 })
  doc.fillColor(secondary).font('Helvetica-Bold').fontSize(15).text(course.title || 'Course', margin + 16, y + 32, { width: contentWidth - 32 })
  doc.fillColor(muted).font('Helvetica').fontSize(9).text(`Report generated on ${generatedDate}`, margin + 16, y + 54, { width: contentWidth - 32 })
  y += 90

  // Summary cards
  const cardGap = 14
  const cardWidth = (contentWidth - cardGap * 2) / 3
  const cardHeight = 84
  const cards = [
    { label: 'Total Students', value: totalStudents, color: primary, accent: '#dbeafe' },
    { label: 'Enrolled Students', value: enrolledStudents, color: '#16a34a', accent: '#dcfce7' },
    { label: 'Not Enrolled Students', value: notEnrolledStudents, color: '#dc2626', accent: '#fee2e2' },
  ]

  cards.forEach((card, index) => {
    const x = margin + index * (cardWidth + cardGap)
    doc.save()
    doc.roundedRect(x, y, cardWidth, cardHeight, 10).fillAndStroke('#ffffff', '#e2e8f0')
    doc.roundedRect(x, y, cardWidth, 6, 10).fill(card.color)
    doc.fillColor(card.color).font('Helvetica-Bold').fontSize(26).text(String(card.value), x, y + 20, { width: cardWidth, align: 'center' })
    doc.fillColor(muted).font('Helvetica').fontSize(9).text(card.label, x, y + 56, { width: cardWidth, align: 'center' })
    doc.restore()
  })

  y += cardHeight + 24
  doc.save()
  doc.roundedRect(margin, y, contentWidth, 42).fill('#f8fafc')
  doc.restore()
  doc.fillColor(muted).font('Helvetica').fontSize(8.5).text(
    'Status definitions: Completed = student has successfully completed all chapters of the assigned course. Not Completed = student is enrolled but has not completed all chapters. Not Enrolled = student is not enrolled in the assigned course.',
    margin + 14,
    y + 11,
    { width: contentWidth - 28, lineGap: 2 },
  )

  drawFooter()

  // Page 2+
  doc.addPage()
  drawHeader('Student-wise Enrollment Report', `${instituteName}  |  ${course.title || 'Course'}`)
  y = 98

  doc.fillColor(secondary).font('Helvetica-Bold').fontSize(13).text('Student-wise Enrollment Report', margin, y, { width: contentWidth })
  doc.fillColor(muted).font('Helvetica').fontSize(9).text(
    'All institute students are listed below with their enrollment and completion status for the assigned course.',
    margin,
    y + 20,
    { width: contentWidth },
  )
  y += 46

  const tableX = margin
  const colWidths = [70, 285, 140]
  const headerHeight = 28
  let tableY = y

  function drawTableHeader(yPos) {
    doc.save()
    doc.roundedRect(tableX, yPos, contentWidth, headerHeight, 6).fill(primary)
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10)
    doc.text('Sr. No.', tableX + 8, yPos + 9, { width: colWidths[0] - 16, align: 'center' })
    doc.text('Student Name', tableX + colWidths[0] + 8, yPos + 9, { width: colWidths[1] - 16, align: 'left' })
    doc.text('Enrollment Status', tableX + colWidths[0] + colWidths[1] + 8, yPos + 9, { width: colWidths[2] - 16, align: 'center' })
    doc.restore()
  }

  drawTableHeader(tableY)
  tableY += headerHeight

  const rowHeight = 26
  rows.forEach((row) => {
    if (tableY + rowHeight > pageHeight - 60) {
      drawFooter()
      doc.addPage()
      drawHeader('Student-wise Enrollment Report (continued)', `${instituteName}  |  ${course.title || 'Course'}`)
      tableY = 98
      drawTableHeader(tableY)
      tableY += headerHeight
    }

    doc.save()
    doc.rect(tableX, tableY, contentWidth, rowHeight).fillAndStroke('#ffffff', '#edf2f7')
    doc.fillColor(secondary).font('Helvetica').fontSize(10)
    doc.text(String(row.serial), tableX + 8, tableY + 8, { width: colWidths[0] - 16, align: 'center' })
    doc.text(row.name, tableX + colWidths[0] + 8, tableY + 8, { width: colWidths[1] - 16, align: 'left' })

    const statusColor = row.status === 'Completed' ? '#16a34a' : row.status === 'Not Completed' ? '#d97706' : '#dc2626'
    const statusBg = row.status === 'Completed' ? '#dcfce7' : row.status === 'Not Completed' ? '#fef3c7' : '#fee2e2'
    const statusX = tableX + colWidths[0] + colWidths[1] + 16
    const statusWidth = colWidths[2] - 32
    doc.roundedRect(statusX, tableY + 5, statusWidth, 16, 8).fill(statusBg)
    doc.fillColor(statusColor).font('Helvetica-Bold').fontSize(8.5).text(row.status, statusX, tableY + 9, { width: statusWidth, align: 'center' })
    doc.restore()
    tableY += rowHeight
  })

  if (rows.length === 0) {
    doc.save()
    doc.roundedRect(tableX, tableY + 6, contentWidth, 34).fill('#f8fafc')
    doc.fillColor(muted).font('Helvetica').fontSize(10).text('No students found for this institute.', tableX, tableY + 16, { width: contentWidth, align: 'center' })
    doc.restore()
  }

  drawFooter()
  doc.end()
})
