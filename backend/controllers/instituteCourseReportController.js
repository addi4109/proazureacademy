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

  const fileName = `${instituteName.replace(/[^a-zA-Z0-9._-]+/g, '_')}_${String(course.title || 'course').replace(/[^a-zA-Z0-9._-]+/g, '_')}_enrollment_report.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)

  const doc = new PDFDocument({ size: 'A4', margin: 40 })
  doc.pipe(res)

  const pageWidth = doc.page.width
  const contentWidth = pageWidth - 80

  function addFooter() {
    const y = doc.page.height - 30
    doc.save()
    doc.fontSize(8).fillColor('#64748b')
    doc.text('ProAzure Academy | Confidential Institute Report', 40, y, { width: contentWidth, align: 'left' })
    doc.text(`Page ${doc.page.number}`, 40, y, { width: contentWidth, align: 'right' })
    doc.restore()
  }

  function drawCard(x, y, width, height, label, value, color) {
    doc.save()
    doc.roundedRect(x, y, width, height, 8).fillAndStroke('#f8fafc', '#e2e8f0')
    doc.fillColor(color).fontSize(20).text(String(value), x, y + 12, { width, align: 'center' })
    doc.fillColor('#475569').fontSize(9).text(label, x, y + 42, { width, align: 'center' })
    doc.restore()
  }

  // Page 1
  doc.fontSize(18).fillColor('#1e3a8a').text('ProAzure Academy', { align: 'center' })
  doc.moveDown(0.2)
  doc.fontSize(12).fillColor('#334155').text('Institute Course Enrollment Report', { align: 'center' })
  doc.moveDown(1)

  let y = doc.y
  if (logoBuffer) {
    try {
      doc.image(logoBuffer, 40, y, { fit: [70, 70], align: 'center', valign: 'center' })
    } catch {
      // ignore invalid image
    }
  }

  const infoX = logoBuffer ? 130 : 40
  doc.fillColor('#0f172a').fontSize(15).text(instituteName, infoX, y)
  doc.fillColor('#475569').fontSize(10)
  const infoLines = [
    `Institute Type: ${profile?.instituteType || '—'}`,
    `Institute Code: ${profile?.instituteCode || '—'}`,
    `Established Year: ${profile?.establishedYear || '—'}`,
    `Affiliated University/Board: ${profile?.affiliatedUniversityBoard || '—'}`,
    `Location/Address: ${profile?.location || '—'}`,
    `Email: ${profile?.accountEmail || '—'}`,
    `Departments: ${profile?.departments || '—'}`,
    `Courses Offered: ${profile?.coursesOffered || '—'}`,
  ]
  let infoY = y + 22
  infoLines.forEach((line) => {
    doc.text(line, infoX, infoY, { width: pageWidth - infoX - 40 })
    infoY += 14
  })

  doc.y = Math.max(y + 90, infoY + 10)
  doc.moveDown(0.5)
  doc.fillColor('#1e3a8a').fontSize(12).text(`Course: ${course.title || 'Course'}`)
  doc.fillColor('#475569').fontSize(10).text(`Report Generated On: ${new Date().toLocaleDateString()}`)
  doc.moveDown(1)

  const cardWidth = (contentWidth - 20) / 3
  const cardHeight = 70
  const cardY = doc.y
  drawCard(40, cardY, cardWidth, cardHeight, 'Total Students', totalStudents, '#1e3a8a')
  drawCard(40 + cardWidth + 10, cardY, cardWidth, cardHeight, 'Enrolled Students', enrolledStudents, '#16a34a')
  drawCard(40 + (cardWidth + 10) * 2, cardY, cardWidth, cardHeight, 'Not Enrolled Students', notEnrolledStudents, '#dc2626')

  doc.y = cardY + cardHeight + 20
  doc.fillColor('#64748b').fontSize(9).text('Status definitions: Completed = course fully completed; Not Completed = enrolled but not fully completed; Not Enrolled = not enrolled in this course.', { width: contentWidth })

  addFooter()

  // Page 2+
  doc.addPage()
  doc.fontSize(15).fillColor('#1e3a8a').text('Student-wise Enrollment Report', { align: 'center' })
  doc.moveDown(0.5)
  doc.fontSize(10).fillColor('#475569').text(`Course: ${course.title || 'Course'}   |   Institute: ${instituteName}`, { align: 'center' })
  doc.moveDown(1)

  const tableX = 40
  const colWidths = [60, 300, 140]
  const headerHeight = 24
  let tableY = doc.y

  function drawTableHeader(yPos) {
    doc.save()
    doc.rect(tableX, yPos, contentWidth, headerHeight).fill('#1e3a8a')
    doc.fillColor('#ffffff').fontSize(10).font('Helvetica-Bold')
    doc.text('Sr. No.', tableX + 5, yPos + 7, { width: colWidths[0] - 10, align: 'center' })
    doc.text('Student Name', tableX + colWidths[0] + 5, yPos + 7, { width: colWidths[1] - 10, align: 'left' })
    doc.text('Enrollment Status', tableX + colWidths[0] + colWidths[1] + 5, yPos + 7, { width: colWidths[2] - 10, align: 'center' })
    doc.restore()
    doc.font('Helvetica')
  }

  drawTableHeader(tableY)
  tableY += headerHeight

  const rowHeight = 22
  rows.forEach((row) => {
    if (tableY + rowHeight > doc.page.height - 50) {
      addFooter()
      doc.addPage()
      doc.fontSize(15).fillColor('#1e3a8a').text('Student-wise Enrollment Report (continued)', { align: 'center' })
      doc.moveDown(1)
      tableY = doc.y
      drawTableHeader(tableY)
      tableY += headerHeight
    }

    doc.save()
    doc.rect(tableX, tableY, contentWidth, rowHeight).stroke('#e2e8f0')
    doc.fillColor('#334155').fontSize(10)
    doc.text(String(row.serial), tableX + 5, tableY + 6, { width: colWidths[0] - 10, align: 'center' })
    doc.text(row.name, tableX + colWidths[0] + 5, tableY + 6, { width: colWidths[1] - 10, align: 'left' })

    const statusColor = row.status === 'Completed' ? '#16a34a' : row.status === 'Not Completed' ? '#d97706' : '#dc2626'
    doc.fillColor(statusColor).text(row.status, tableX + colWidths[0] + colWidths[1] + 5, tableY + 6, { width: colWidths[2] - 10, align: 'center' })
    doc.restore()
    tableY += rowHeight
  })

  if (rows.length === 0) {
    doc.fillColor('#64748b').fontSize(10).text('No students found for this institute.', tableX, tableY + 10, { width: contentWidth, align: 'center' })
  }

  addFooter()
  doc.end()
})
