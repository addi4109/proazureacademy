import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  enrollCourse,
  getLearningProgress,
  listMyEnrollments,
  saveLearningProgress,
  submitAssessment,
} from '../controllers/learningEnrollmentController.js'
import { getCourse } from '../controllers/coursesController.js'

const router = Router()

router.get('/enrollments/mine', requireFirebaseUser, listMyEnrollments)
router.post('/enrollments', requireFirebaseUser, enrollCourse)

// `fetchLearningCourse` uses /v1/learning/courses/:id; reuse public /courses/:id handler.
router.get('/courses/:id', getCourse)

// `fetchLearningProgress` / `saveLearningProgress`: persist per-user chapter progress.
router.get('/progress/:courseId', requireFirebaseUser, getLearningProgress)
router.put('/progress/:courseId', requireFirebaseUser, saveLearningProgress)

// `submitQuizAttempt`: grade the chapter quiz and persist the result.
router.post('/assessments/:courseId/submit', requireFirebaseUser, submitAssessment)

export default router
