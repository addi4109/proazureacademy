import { Router } from 'express'
import { verifyTurnstile } from '../middlewares/turnstileMiddleware.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { authRateLimit, registrationRateLimit } from '../middlewares/rateLimit.middleware.js'

const router = Router()

router.post('/login', authRateLimit, verifyTurnstile('user_login'), asyncHandler(async (req, res) => {
  res.json({ ok: true })
}))

router.post('/register', registrationRateLimit, verifyTurnstile('user_register'), asyncHandler(async (req, res) => {
  res.json({ ok: true })
}))

export default router
