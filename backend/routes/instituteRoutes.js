import { Router } from 'express'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import {
  createInstitute,
  deleteInstitute,
  listInstitutes,
  updateInstitute,
} from '../controllers/instituteController.js'

const router = Router()

router.get('/', listInstitutes)
router.post('/', requireAdmin, createInstitute)
router.put('/:id', requireAdmin, updateInstitute)
router.delete('/:id', requireAdmin, deleteInstitute)

export default router
