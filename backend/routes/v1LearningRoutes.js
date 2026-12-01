import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { enrollCourse, listMyEnrollments } from '../controllers/learningEnrollmentController.js'

const router = Router()

router.get('/enrollments/mine', requireFirebaseUser, listMyEnrollments)
router.post('/enrollments', requireFirebaseUser, enrollCourse)

export default router
