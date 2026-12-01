import { createApiClient } from '../vendor/proazure/api-client'

const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'https://proazureacademy-he5k.onrender.com/api'

const client = createApiClient({ baseUrl: API_BASE })

export function requestPasswordReset(email) {
  return client.post('/auth/forgot-password', { email }, { timeoutMs: 20000 })
}

export function resetPassword({ token, password }) {
  return client.post('/auth/reset-password', { token, password }, { timeoutMs: 25000 })
}
