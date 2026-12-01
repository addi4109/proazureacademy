import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  assignOnlineSession,
  createOnlineSession,
  deleteOnlineSession,
  listMyOnlineSessions,
  listOnlineSessions,
} from '../controllers/onlineSessionsController.js'

const router = Router()

router.get('/mine', requireFirebaseUser, listMyOnlineSessions)
router.get('/', requireAdmin, listOnlineSessions)
router.post('/', requireAdmin, createOnlineSession)
router.post('/:id/assign', requireAdmin, assignOnlineSession)
router.delete('/:id', requireAdmin, deleteOnlineSession)

export default router
