import { createApiClient } from '../vendor/proazure/api-client'

import { API_BASE } from './apiConfig.js'

const client = createApiClient({ baseUrl: API_BASE })

export function requestPasswordReset(email) {
  return client.post('/auth/forgot-password', { email }, { timeoutMs: 20000 })
}

export function resetPassword({ token, password }) {
  return client.post('/auth/reset-password', { token, password }, { timeoutMs: 25000 })
}

async function postWithRetry(path, body, timeoutMs) {
  try {
    return await client.post(path, body, { timeoutMs })
  } catch (error) {
    // Retry once on cold-start / gateway failures.
    if (error?.status === 502 || error?.status === 503 || error?.status === 0) {
      await new Promise((resolve) => setTimeout(resolve, 5000))
      return client.post(path, body, { timeoutMs })
    }
    throw error
  }
}

export function requestOtp(email) {
  return postWithRetry('/auth/send-otp', { email }, 60000)
}

export function verifyOtp({ email, otp }) {
  return postWithRetry('/auth/verify-otp', { email, otp }, 60000)
}




