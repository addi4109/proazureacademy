import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  checkCourseAccess,
  createCourseAssignment,
  deleteCourseAssignment,
  listAssignedCourses,
  listCourseAssignments,
} from '../controllers/courseAssignmentController.js'

const router = Router()

router.get('/available', requireFirebaseUser, listAssignedCourses)
router.get('/access', requireFirebaseUser, checkCourseAccess)
router.get('/', requireAdmin, listCourseAssignments)
router.post('/', requireAdmin, createCourseAssignment)
router.delete('/:id', requireAdmin, deleteCourseAssignment)

export default router
