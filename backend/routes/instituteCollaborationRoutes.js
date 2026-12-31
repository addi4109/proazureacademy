import { Router } from 'express'
import {
  createInstituteCollaboration,
  deleteInstituteCollaboration,
  listInstituteCollaborations,
  updateInstituteCollaboration,
} from '../controllers/instituteCollaborationController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listInstituteCollaborations)
router.post('/', requireAdmin, upload.single('photo'), createInstituteCollaboration)
router.put('/:id', requireAdmin, upload.single('photo'), updateInstituteCollaboration)
router.delete('/:id', requireAdmin, deleteInstituteCollaboration)

export default router
