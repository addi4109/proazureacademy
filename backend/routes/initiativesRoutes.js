import { Router } from 'express'
import {
  addProgram,
  deleteFramework,
  deleteProgram,
  getInitiative,
  updateProgram,
  uploadFramework,
} from '../controllers/initiativesController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/:slug', publicReadCache(), getInitiative)
router.post('/:slug/framework', requireAdmin, upload.single('photo'), uploadFramework)
router.delete('/:slug/framework', requireAdmin, deleteFramework)
router.post('/:slug/programs', requireAdmin, addProgram)
router.put('/:slug/programs/:programId', requireAdmin, updateProgram)
router.delete('/:slug/programs/:programId', requireAdmin, deleteProgram)

export default router
