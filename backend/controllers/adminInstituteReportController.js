import { ObjectId } from '../lib/objectId.js'
import PDFDocument from 'pdfkit'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { coursesModel } from '../models/coursesModel.js'
import { courseAssignmentsModel } from '../models/courseAssignmentModel.js'
import { registrationApprovalModel } from '../models/registrationApprovalModel.js'
import { database } from '../database.js'
import { findInstituteByIdentifier } from '../services/instituteIdService.js'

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

  const generatedDate = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
  const safeName = (value) => String(value || 'report').replace(/[^a-zA-Z0-9._-]+/g, '_')
  const fileName = `${safeName(report.institute.name)}_${safeName(course.title)}_${role}_report.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`)

  const doc = new PDFDocument({ size: 'A4', margins: { top: 50, bottom: 50, left: 45, right: 45 } })
  doc.pipe(res)

  const pageWidth = doc.page.width
  const contentWidth = pageWidth - 90
  const margin = 45

  doc.fillColor('#102b50').font('Helvetica-Bold').fontSize(18).text('ProAzure Academy')
  doc.moveDown(0.2)
  doc.fillColor('#172b45').fontSize(14).text(report.institute.name)
  doc.fillColor('#1769aa').fontSize(10).font('Helvetica-Bold').text(report.title)
  doc.moveDown(1)

  doc.fillColor('#172b45').font('Helvetica-Bold').fontSize(13).text(course.title)
  doc.font('Helvetica').fontSize(9).fillColor('#64748b')
  doc.text(`Role: ${report.roleLabel}`)
  doc.text(`Start date: ${course.startDate || '—'}    End date: ${course.endDate || '—'}`)
  doc.text(`Report generated: ${generatedDate}`)
  doc.moveDown(0.8)

  doc.fillColor('#172b45').font('Helvetica-Bold').fontSize(11).text('Summary')
  doc.moveDown(0.3)
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor('#374151')
    .text(
      `Assigned: ${course.assigned}    Enrolled: ${course.enrolled}    Completed: ${course.completed}    Not enrolled: ${course.notEnrolled}`,
    )
  doc.moveDown(0.9)

  doc.fillColor('#172b45').font('Helvetica-Bold').fontSize(11).text('Participants')
  doc.moveDown(0.4)

  const columns = [
    { label: 'Sr.', width: 34 },
    { label: 'Name', width: contentWidth * 0.38 },
    { label: 'Email', width: contentWidth * 0.36 },
    { label: 'Status', width: contentWidth * 0.22 },
  ]
  const headerHeight = 22
  const rowHeight = 20

  function drawHeader() {
    let x = margin
    doc.save().rect(margin, doc.y, contentWidth, headerHeight).fill('#102b50').restore()
    doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(8.5)
    columns.forEach((column) => {
      doc.text(column.label, x + 5, doc.y - headerHeight + 7, { width: column.width - 10 })
      x += column.width
    })
    doc.y += headerHeight
  }

  drawHeader()

  course.participants.forEach((participant, index) => {
    if (doc.y + rowHeight > doc.page.height - 60) {
      doc.addPage()
      drawHeader()
    }

    const rowTop = doc.y
    if (index % 2 === 0) {
      doc.save().rect(margin, rowTop, contentWidth, rowHeight).fill('#f1f5f9').restore()
    }

    let x = margin
    const values = [
      String(index + 1),
      participant.name,
      participant.email || '—',
      participant.status,
    ]
    values.forEach((value, columnIndex) => {
      doc
        .fillColor(participant.status === 'Completed' && columnIndex === 3 ? '#15803d' : '#1f2937')
        .font(columnIndex === 3 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(8.5)
        .text(value, x + 5, rowTop + 6, { width: columns[columnIndex].width - 10, lineBreak: false })
      x += columns[columnIndex].width
    })

    doc.save().rect(margin, rowTop, contentWidth, rowHeight).stroke('#cbd5e1').restore()
    doc.y = rowTop + rowHeight
  })

  if (!course.participants.length) {
    doc.font('Helvetica').fontSize(9.5).fillColor('#64748b').text('No participants found for this course.')
  }

  doc.end()
})
