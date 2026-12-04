import { createApiClient } from '../vendor/proazure/api-client'

const API_BASE = '/api'

const client = createApiClient({ baseUrl: API_BASE })

export function requestPasswordReset(email) {
  return client.post('/auth/forgot-password', { email }, { timeoutMs: 20000 })
}

export function resetPassword({ token, password }) {
  return client.post('/auth/reset-password', { token, password }, { timeoutMs: 25000 })
}

export function requestOtp(email) {
  return client.post('/auth/send-otp', { email }, { timeoutMs: 20000 })
}

export function verifyOtp({ email, otp }) {
  return client.post('/auth/verify-otp', { email, otp }, { timeoutMs: 20000 })
}




