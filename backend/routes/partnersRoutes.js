import { Router } from 'express'
import {
  createPartner,
  deletePartner,
  listPartners,
  updatePartner,
} from '../controllers/partnersController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listPartners)
router.post('/', requireAdmin, upload.single('photo'), createPartner)
router.put('/:id', requireAdmin, upload.single('photo'), updatePartner)
router.delete('/:id', requireAdmin, deletePartner)

export default router
