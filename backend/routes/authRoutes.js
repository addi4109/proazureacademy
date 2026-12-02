import { Router } from 'express'
import { captchaVerified } from '../controllers/authController.js'
import { forgotPassword, resetPassword } from '../controllers/passwordResetController.js'
import { sendVerificationEmail } from '../controllers/verificationController.js'
import { allowUnverifiedEmail, requireFirebaseUser } from '../middlewares/authMiddleware.js'
import {
  authRateLimit,
  passwordResetConfirmRateLimit,
  passwordResetRequestRateLimit,
} from '../middlewares/rateLimit.middleware.js'
import { verifyTurnstile } from '../middlewares/turnstileMiddleware.js'

const router = Router()

router.post('/login', authRateLimit, verifyTurnstile('user_login'), captchaVerified)
router.post('/register', authRateLimit, verifyTurnstile('user_register'), captchaVerified)

// Custom email-verification email (not the Firebase default template). Requires
// an authenticated but not-yet-email-verified account.
router.post(
  '/send-verification-email',
  authRateLimit,
  allowUnverifiedEmail,
  requireFirebaseUser,
  sendVerificationEmail,
)

// Token-based password reset. No CAPTCHA here: the endpoints are rate limited,
// respond generically, and the reset step requires a single-use emailed token.
router.post('/forgot-password', passwordResetRequestRateLimit, forgotPassword)
router.post('/reset-password', passwordResetConfirmRateLimit, resetPassword)

export default router
