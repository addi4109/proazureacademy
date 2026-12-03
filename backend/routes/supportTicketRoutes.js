import { Router } from 'express'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  createSupportTicket,
  listMySupportTickets,
  listSupportTickets,
  updateSupportTicketStatus,
} from '../controllers/supportTicketController.js'

const router = Router()

router.post('/', requireFirebaseUser, createSupportTicket)
router.get('/mine', requireFirebaseUser, listMySupportTickets)
router.get('/', requireAdmin, listSupportTickets)
router.patch('/:id/status', requireAdmin, updateSupportTicketStatus)

export default router
