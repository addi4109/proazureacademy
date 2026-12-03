import { Router } from 'express'
import {
  createPlacement,
  deletePlacement,
  listPlacements,
  updatePlacement,
} from '../controllers/placementsController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', listPlacements)
router.post('/', requireAdmin, upload.single('photo'), createPlacement)
router.put('/:id', requireAdmin, upload.single('photo'), updatePlacement)
router.delete('/:id', requireAdmin, deletePlacement)

export default router