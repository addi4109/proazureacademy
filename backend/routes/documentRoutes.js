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

function readCookie(req, name) {
  const raw = req.get('cookie') || ''
  const match = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))
  if (!match) return ''
  try {
    return decodeURIComponent(match.slice(name.length + 1))
  } catch {
    return match.slice(name.length + 1)
  }
}

// Admin downloads rely on the admin_session cookie, while portal users send a
// Firebase ID token. Accept either before rejecting the request.
async function authorizeDocumentDownload(req, res, next) {
  const header = req.get('authorization') || ''
  const bearerToken = header.startsWith('Bearer ') ? header.slice(7) : ''
  const cookieToken = readCookie(req, 'admin_session')
  const adminToken = cookieToken || bearerToken

  if (adminToken) {
    try {
      const session = await getAdminSession(adminToken)
      if (session) {
        req.admin = session
        req.adminToken = adminToken
        return next()
      }
    } catch {}
  }

  if (!bearerToken) {
    return res.status(401).json({
      error: 'Login session is required.',
      requestId: req.requestId,
    })
  }

  return requireFirebaseUser(req, res, next)
}

router.get('/mine', requireFirebaseUser, listMyDocuments)
router.get('/:id/download', authorizeDocumentDownload, downloadDocument)
router.get('/', requireAdmin, listDocuments)
router.post('/', requireAdmin, uploadDocument.single('file'), createDocument)
router.delete('/:id', requireAdmin, deleteDocument)

export default router
