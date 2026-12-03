import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  createNotification,
  deleteAdminNotification,
  deleteMyNotification,
  listAdminNotifications,
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.js'

const router = Router()

router.post('/', requireAdmin, createNotification)
router.get('/', requireAdmin, listAdminNotifications)
router.delete('/:id', requireAdmin, deleteAdminNotification)

router.get('/mine', requireFirebaseUser, listMyNotifications)
router.patch('/:id/read', requireFirebaseUser, markNotificationRead)
router.patch('/read-all', requireFirebaseUser, markAllNotificationsRead)
router.delete('/:id/mine', requireFirebaseUser, deleteMyNotification)

export default router
