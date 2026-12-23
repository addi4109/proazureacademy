import { Router } from 'express'
import {
  createNews,
  deleteNews,
  getNews,
  listNews,
  updateNews,
} from '../controllers/newsController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'
import { publicReadCache } from '../middlewares/cacheControl.middleware.js'
import { upload } from '../middlewares/uploadMiddleware.js'

const router = Router()

router.get('/', publicReadCache(), listNews)
router.get('/:identifier', publicReadCache(), getNews)
router.post('/', requireAdmin, upload.single('photo'), createNews)
router.put('/:id', requireAdmin, upload.single('photo'), updateNews)
router.delete('/:id', requireAdmin, deleteNews)

export default router
