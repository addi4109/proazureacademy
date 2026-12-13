// Centralized API configuration. All portals import API_BASE from here.
// In production set VITE_API_BASE_URL to the EC2 backend origin including the /api prefix.
// Example: VITE_API_BASE_URL=http://13.211.109.63/api
const raw =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  (import.meta.env.PROD ? 'http://13.211.109.63/api' : '')
export const API_BASE = String(raw).trim().replace(/\/+$/, '') || '/api'

export function apiUrl(path = '') {
  const normalizedPath = String(path || '').startsWith('/') ? String(path) : `/${String(path || '')}`
  return `${API_BASE}${normalizedPath}`
}

export default API_BASE
