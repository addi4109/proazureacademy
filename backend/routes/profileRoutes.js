import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { requireSelfAccess } from '../middlewares/ownership.middleware.js'
import { getProfile, saveProfile, saveRole } from '../controllers/profileController.js'

const router = Router()

router.use(requireFirebaseUser, requireSelfAccess)
router.get('/:accountId', getProfile)
router.put('/:accountId', saveProfile)
router.put('/:accountId/role', saveRole)

export default router
