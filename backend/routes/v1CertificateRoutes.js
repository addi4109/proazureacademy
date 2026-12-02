import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  getCertificate,
  issueCertificate,
  verifyCertificate,
} from '../controllers/certificatesController.js'

const router = Router()

// `verifyCertificateNumber` is public and must be matched before `/:courseId`.
router.get('/verify/:certificateNumber', verifyCertificate)
router.get('/:courseId', requireFirebaseUser, getCertificate)
router.post('/:courseId/issue', requireFirebaseUser, issueCertificate)

export default router
