import { Router } from 'express'
import {
  createMember,
  deleteMember,
  listMembers,
  updateMember,
} from '../controllers/executiveTeamController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listMembers)
router.post('/', requireAdmin, upload.single('photo'), createMember)
router.put('/:id', requireAdmin, upload.single('photo'), updateMember)
router.delete('/:id', requireAdmin, deleteMember)

export default router
