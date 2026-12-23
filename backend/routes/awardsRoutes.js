import { Router } from 'express'
import {
  createAward,
  deleteAward,
  listAwards,
  updateAward,
} from '../controllers/awardsController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listAwards)
router.post('/', requireAdmin, upload.single('photo'), createAward)
router.put('/:id', requireAdmin, upload.single('photo'), updateAward)
router.delete('/:id', requireAdmin, deleteAward)

export default router
