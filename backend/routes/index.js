import { Router } from 'express'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { registerObservabilityRoutes } from './v1ObservabilityRoutes.js'
import adminRoutes from './adminRoutes.js'
import authRoutes from './authRoutes.js'
import awardsRoutes from './awardsRoutes.js'
import coursesRoutes from './coursesRoutes.js'
import certificatesRoutes from './v1CertificateRoutes.js'
import courseAssignmentRoutes from './courseAssignmentRoutes.js'
import documentRoutes from './documentRoutes.js'
import enquiryRoutes from './enquiryRoutes.js'
import imageRoutes from './imageRoutes.js'
import executiveTeamRoutes from './executiveTeamRoutes.js'
import initiativesRoutes from './initiativesRoutes.js'
import instituteCollaborationRoutes from './instituteCollaborationRoutes.js'
import instituteProfileRoutes from './instituteProfileRoutes.js'
import instituteRoutes from './instituteRoutes.js'
import instituteReportRoutes from './instituteReportRoutes.js'
import newsRoutes from './newsRoutes.js'
import notificationRoutes from './notificationRoutes.js'
import onlineSessionsRoutes from './onlineSessionsRoutes.js'
import partnersRoutes from './partnersRoutes.js'
import placementsRoutes from './placementsRoutes.js'
import profileRoutes from './profileRoutes.js'
import programmingQuestionsRoutes from './programmingQuestionsRoutes.js'
import supportTicketRoutes from './supportTicketRoutes.js'
import registrationApprovalRoutes from './registrationApprovalRoutes.js'
import universitiesRoutes from './universitiesRoutes.js'
import userRoutes from './userRoutes.js'
import v1LearningRoutes from './v1LearningRoutes.js'

const router = Router()

router.use('/admin', adminRoutes)
router.use('/auth', authRoutes)
router.use('/executive-team', executiveTeamRoutes)
router.use('/awards-certificates', awardsRoutes)
router.use('/courses', coursesRoutes)
router.use('/v1/certificates', certificatesRoutes)
router.use('/course-assignments', courseAssignmentRoutes)
router.use('/corporate-partners', partnersRoutes)
router.use('/placements', placementsRoutes)
router.use('/documents', documentRoutes)
router.use('/enquiries', enquiryRoutes)
router.use('/images', imageRoutes)
router.use('/nodal-universities', universitiesRoutes)
router.use('/online-sessions', onlineSessionsRoutes)
router.use('/initiatives', initiativesRoutes)
router.use('/institute-profile', instituteProfileRoutes)
router.use('/institute-collaboration', instituteCollaborationRoutes)
router.use('/institutes', instituteRoutes)
router.use('/institute-reports', instituteReportRoutes)
router.use('/news', newsRoutes)
router.use('/notifications', notificationRoutes)
router.use('/profiles', profileRoutes)
router.use('/programming-questions', programmingQuestionsRoutes)
router.use('/support-tickets', supportTicketRoutes)
router.use('/approvals', registrationApprovalRoutes)
router.use('/users', userRoutes)
router.use('/v1/learning', v1LearningRoutes)

registerObservabilityRoutes(router, requireAdmin)

export default router
