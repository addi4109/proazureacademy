import { Router } from 'express'
import {
  createInstituteProfile,
  deleteInstituteProfile,
  deleteInstituteProfileLogo,
  listInstituteProfiles,
  listMyInstituteProfile,
  saveMyInstituteProfile,
  updateInstituteProfile,
} from '../controllers/instituteProfileController.js'
import { generateInstituteCourseReport } from '../controllers/instituteCourseReportController.js'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', listInstituteProfiles)
router.get('/mine', requireFirebaseUser, listMyInstituteProfile)
router.get('/course-report', requireFirebaseUser, generateInstituteCourseReport)
router.post('/mine', requireFirebaseUser, upload.single('photo'), saveMyInstituteProfile)
router.post('/', requireAdmin, upload.single('photo'), createInstituteProfile)
router.put('/:id', requireAdmin, upload.single('photo'), updateInstituteProfile)
router.delete('/:id/logo', requireAdmin, deleteInstituteProfileLogo)
router.delete('/:id', requireAdmin, deleteInstituteProfile)

export default router
