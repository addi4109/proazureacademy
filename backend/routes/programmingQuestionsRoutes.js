import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { createRateLimit } from '../middlewares/rateLimit.middleware.js'
import {
  createProgrammingQuestion,
  deleteProgrammingQuestion,
  getProgrammingQuestion,
  listProgrammingQuestions,
  runProgrammingCode,
  updateProgrammingQuestion,
} from '../controllers/programmingQuestionsController.js'

const router = Router()

const runRateLimit = createRateLimit({
  name: 'programming-run',
  windowMs: 60_000,
  max: 12,
  message: 'Too many code runs. Please wait a moment and try again.',
})

router.get('/', requireAdmin, listProgrammingQuestions)
router.post('/', requireAdmin, createProgrammingQuestion)

router.post('/run', requireFirebaseUser, runRateLimit, runProgrammingCode)

router.get('/:id', requireFirebaseUser, getProgrammingQuestion)
router.put('/:id', requireAdmin, updateProgrammingQuestion)
router.delete('/:id', requireAdmin, deleteProgrammingQuestion)

export default router
