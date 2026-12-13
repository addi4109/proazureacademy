import { Router } from 'express'
import { captchaVerified } from '../controllers/authController.js'
import { sendVerificationEmail } from '../controllers/emailVerificationController.js'
import { forgotPassword, resetPassword } from '../controllers/passwordResetController.js'
import { sendOtp, verifyOtp } from '../controllers/passwordResetOtpController.js'
import { validateBody } from '../middlewares/validate.middleware.js'
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  sendOtpSchema,
  verifyOtpSchema,
} from '../validators/authValidators.js'
import { sendLoginOtp, verifyLoginOtpHandler } from '../controllers/loginOtpController.js'
import {
  authRateLimit,
  passwordResetConfirmRateLimit,
  passwordResetRequestRateLimit,
  verificationEmailRateLimit,
} from '../middlewares/rateLimit.middleware.js'
import { verifyTurnstile } from '../middlewares/turnstileMiddleware.js'
import { allowUnverifiedEmail, requireFirebaseUser } from '../middlewares/authMiddleware.js'

const router = Router()

router.post('/login', authRateLimit, verifyTurnstile('user_login'), captchaVerified)
router.post('/register', authRateLimit, verifyTurnstile('user_register'), captchaVerified)

// Custom verification email delivery. Firebase generates the verification link;
// Nodemailer delivers it through the configured Gmail account.
router.post(
  '/send-verification-email',
  verificationEmailRateLimit,
  allowUnverifiedEmail,
  requireFirebaseUser,
  sendVerificationEmail,
)

// Mandatory email OTP two-factor authentication for user logins.
// CAPTCHA protects OTP issuance and verification from automated abuse.
router.post('/login-otp/send', authRateLimit, verifyTurnstile('user_login'), sendLoginOtp)
router.post('/login-otp/verify', authRateLimit, verifyTurnstile('user_login'), verifyLoginOtpHandler)
router.post('/login-otp/resend', authRateLimit, verifyTurnstile('user_login'), sendLoginOtp)

// Token-based password reset. No CAPTCHA here: the endpoints are rate limited,
// respond generically, and the reset step requires a single-use emailed token.
router.post('/forgot-password', passwordResetRequestRateLimit, validateBody(forgotPasswordSchema), forgotPassword)
router.post('/send-otp', passwordResetRequestRateLimit, validateBody(sendOtpSchema), sendOtp)
router.post('/verify-otp', passwordResetConfirmRateLimit, validateBody(verifyOtpSchema), verifyOtp)
router.post('/reset-password', passwordResetConfirmRateLimit, validateBody(resetPasswordSchema), resetPassword)

export default router
