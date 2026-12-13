import { Router } from 'express'
import {
  downloadAdminInstituteReport,
  listAdminInstituteReports,
} from '../controllers/adminInstituteReportController.js'
import { requireAdmin } from '../middlewares/authMiddleware.js'

const router = Router()

router.get('/', requireAdmin, listAdminInstituteReports)
router.get('/download', requireAdmin, downloadAdminInstituteReport)

export default router
