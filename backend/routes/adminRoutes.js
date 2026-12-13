import { Router } from 'express'
import {
  acceptInvite,
  changePassword,
  confirmMfa,
  createAccount,
  disableAccountMfa,
  enrollMfa,
  listAccounts,
  login,
  logout,
  logoutAll,
  me,
  resetAccountPassword,
  rotateSession,
  unlockAccount,
  updateAccount,
  verifyMfa,
} from '../controllers/adminController.js'
import { requireAdmin, requireMfaEnrolled, requirePermission } from '../middlewares/authMiddleware.js'
import {
  adminLoginRateLimit,
  adminMfaRateLimit,
  adminSetupRateLimit,
  authRateLimit,
} from '../middlewares/rateLimit.middleware.js'
import { verifyTurnstile } from '../middlewares/turnstileMiddleware.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { validateBody } from '../middlewares/validate.middleware.js'
import { adminLoginSchema } from '../validators/authValidators.js'
import { ADMIN_PERMISSIONS } from '../models/adminAccountModel.js'

const router = Router()

router.post('/login', adminLoginRateLimit, verifyTurnstile('admin_login'), validateBody(adminLoginSchema), asyncHandler(login))
router.post('/mfa/verify', adminMfaRateLimit, asyncHandler(verifyMfa))
router.post('/accounts/accept-invite', adminSetupRateLimit, asyncHandler(acceptInvite))

// Enforce MFA enrollment for privileged accounts on all subsequent (protected) routes.
router.use(requireAdmin, requireMfaEnrolled)

router.post('/logout', authRateLimit, requireAdmin, asyncHandler(logout))
router.post('/logout-all', authRateLimit, requireAdmin, asyncHandler(logoutAll))
router.post('/session/rotate', authRateLimit, requireAdmin, asyncHandler(rotateSession))
router.get('/me', requireAdmin, asyncHandler(me))
router.post('/password/change', authRateLimit, requireAdmin, asyncHandler(changePassword))

router.post('/mfa/enroll', authRateLimit, requireAdmin, asyncHandler(enrollMfa))
router.post('/mfa/confirm', authRateLimit, requireAdmin, asyncHandler(confirmMfa))
router.post('/mfa/disable', authRateLimit, requireAdmin, asyncHandler(disableAccountMfa))

router.get(
  '/accounts',
  requireAdmin,
  requirePermission(ADMIN_PERMISSIONS.ACCOUNTS_READ),
  asyncHandler(listAccounts),
)
router.post(
  '/accounts',
  requireAdmin,
  requirePermission(ADMIN_PERMISSIONS.ACCOUNTS_WRITE),
  asyncHandler(createAccount),
)
router.patch(
  '/accounts/:id',
  requireAdmin,
  requirePermission(ADMIN_PERMISSIONS.ACCOUNTS_WRITE),
  asyncHandler(updateAccount),
)
router.post(
  '/accounts/:id/reset-password',
  requireAdmin,
  requirePermission(ADMIN_PERMISSIONS.ACCOUNTS_WRITE),
  asyncHandler(resetAccountPassword),
)
router.post(
  '/accounts/:id/unlock',
  requireAdmin,
  requirePermission(ADMIN_PERMISSIONS.ACCOUNTS_WRITE),
  asyncHandler(unlockAccount),
)

export default router
