import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { registrationRateLimit, statusRateLimit } from '../middlewares/rateLimit.middleware.js'
import {
  checkInstituteAccountExists,
  createRegistration,
  decideInstituteFaculty,
  decideInstituteStudent,
  decideRegistration,
  deleteInstituteFaculty,
  deleteInstituteStudent,
  getRegistrationStatus,
  listInstituteFaculty,
  listInstituteStudents,
  listRegistrations,
  setInstituteFacultyActive,
  setInstituteStudentActive,
} from '../controllers/registrationApprovalController.js'

const router = Router()

// Registration details are only accepted from accounts with a verified email.
router.post('/register', registrationRateLimit, requireFirebaseUser, createRegistration)
router.get('/status', statusRateLimit, requireFirebaseUser, getRegistrationStatus)
router.get('/institute-account-exists', statusRateLimit, checkInstituteAccountExists)
router.get('/institute-students', requireFirebaseUser, listInstituteStudents)
router.post('/institute-students/:id/approve', requireFirebaseUser, decideInstituteStudent('approved'))
router.post('/institute-students/:id/reject', requireFirebaseUser, decideInstituteStudent('rejected'))
router.post('/institute-students/:id/deactivate', requireFirebaseUser, setInstituteStudentActive(false))
router.post('/institute-students/:id/activate', requireFirebaseUser, setInstituteStudentActive(true))
router.delete('/institute-students/:id', requireFirebaseUser, deleteInstituteStudent())
router.get('/institute-faculty', requireFirebaseUser, listInstituteFaculty)
router.post('/institute-faculty/:id/approve', requireFirebaseUser, decideInstituteFaculty('approved'))
router.post('/institute-faculty/:id/reject', requireFirebaseUser, decideInstituteFaculty('rejected'))
router.post('/institute-faculty/:id/deactivate', requireFirebaseUser, setInstituteFacultyActive(false))
router.post('/institute-faculty/:id/activate', requireFirebaseUser, setInstituteFacultyActive(true))
router.delete('/institute-faculty/:id', requireFirebaseUser, deleteInstituteFaculty())
router.get('/', requireAdmin, listRegistrations)
router.post('/:id/approve', requireAdmin, decideRegistration('approved'))
router.post('/:id/reject', requireAdmin, decideRegistration('rejected'))

export default router
