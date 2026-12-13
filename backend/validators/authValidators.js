import { z } from 'zod'

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
})

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(1).max(512),
  password: z.string().min(8).max(128),
})

export const sendOtpSchema = z.object({
  email: z.string().trim().email().max(254),
})

export const verifyOtpSchema = z.object({
  email: z.string().trim().email().max(254),
  otp: z.string().trim().min(4).max(12),
})

export const adminLoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
})
