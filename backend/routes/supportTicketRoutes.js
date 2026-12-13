import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { authRateLimit } from '../middlewares/rateLimit.middleware.js'
import {
  createSupportTicket,
  listMySupportTickets,
  listSupportTickets,
  updateSupportTicketStatus,
  replyToSupportTicket,
  markSupportTicketRead,
} from '../controllers/supportTicketController.js'

const router = Router()

router.post('/', authRateLimit, requireFirebaseUser, createSupportTicket)
router.get('/mine', requireFirebaseUser, listMySupportTickets)
router.get('/', requireAdmin, listSupportTickets)
router.patch('/:id/status', requireAdmin, updateSupportTicketStatus)
router.post('/:id/reply', requireAdmin, replyToSupportTicket)
router.patch('/:id/read', requireFirebaseUser, markSupportTicketRead)

export default router
