import { Router } from 'express'
import {
  createDocument,
  deleteDocument,
  downloadDocument,
  listDocuments,
  listMyDocuments,
} from '../controllers/documentController.js'
import { requireAdmin, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { uploadDocument } from '../middlewares/uploadMiddleware.js'
import { getAdminSession } from '../services/authService.js'

const router = Router()

async function authorizeDocumentDownload(req, res, next) {
  const header = req.get('authorization') || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!token) return requireFirebaseUser(req, res, next)

  try {
    const session = await getAdminSession(token)
    if (session) {
      req.admin = session
      req.adminToken = token
      return next()
    }
  } catch {}

  return requireFirebaseUser(req, res, next)
}

router.get('/mine', requireFirebaseUser, listMyDocuments)
router.get('/:id/download', authorizeDocumentDownload, downloadDocument)
router.get('/', requireAdmin, listDocuments)
router.post('/', requireAdmin, uploadDocument.single('file'), createDocument)
router.delete('/:id', requireAdmin, deleteDocument)

export default router
