import { Router } from 'express'
import {
  createUniversity,
  deleteUniversity,
  listUniversities,
  updateUniversity,
} from '../controllers/universitiesController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listUniversities)
router.post('/', requireAdmin, upload.single('photo'), createUniversity)
router.put('/:id', requireAdmin, upload.single('photo'), updateUniversity)
router.delete('/:id', requireAdmin, deleteUniversity)

export default router
