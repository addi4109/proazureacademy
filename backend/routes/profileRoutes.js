import { Router } from 'express'
import { requireFirebaseUser } from '../middlewares/authMiddleware.js'
import { authRateLimit } from '../middlewares/rateLimit.middleware.js'
import { requireSelfAccess } from '../middlewares/ownership.middleware.js'
import { validateBody } from '../middlewares/validate.middleware.js'
import { saveProfileSchema } from '../validators/profileValidators.js'
import { getProfile, saveProfile, saveRole } from '../controllers/profileController.js'

const router = Router()

router.use(requireFirebaseUser, requireSelfAccess)
router.get('/:accountId', getProfile)
router.put('/:accountId', authRateLimit, validateBody(saveProfileSchema), saveProfile)
router.put('/:accountId/role', authRateLimit, saveRole)

export default router
