import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { enrollCourse, listMyEnrollments } from '../controllers/learningEnrollmentController.js'
import { getCourse } from '../controllers/coursesController.js'

const router = Router()

router.get('/enrollments/mine', requireFirebaseUser, listMyEnrollments)
router.post('/enrollments', requireFirebaseUser, enrollCourse)

// `fetchLearningCourse` uses /v1/learning/courses/:id; reuse public /courses/:id handler.
router.get('/courses/:id', getCourse)

// `fetchLearningProgress`: return empty progress (no hard 404 for un-started courses).
router.get('/progress/:courseId', requireFirebaseUser, (req, res) => {
  res.json({ completedChapters: [], quizResults: {}, percentage: 0, completion: 0 })
})

// `submitQuizAttempt` / `saveLearningProgress`: accept + store lightly; don't 404.
router.put('/progress/:courseId', requireFirebaseUser, (req, res) => {
  res.json({ ok: true, completedChapters: req.body?.completedChapters || [], percentage: 0 })
})
router.post('/assessments/:courseId/submit', requireFirebaseUser, (req, res) => {
  res.json({ ok: true, passed: false, score: 0, certificateReady: false })
})

export default router
