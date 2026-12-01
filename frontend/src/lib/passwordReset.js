import { createApiClient } from '../vendor/proazure/api-client'

const API_BASE = String(import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')

const client = createApiClient({ baseUrl: API_BASE })

export function requestPasswordReset(email) {
  return client.post('/auth/forgot-password', { email }, { timeoutMs: 20000 })
}

export function resetPassword({ token, password }) {
  return client.post('/auth/reset-password', { token, password }, { timeoutMs: 25000 })
}
