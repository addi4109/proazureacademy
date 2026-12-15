import { AsyncLocalStorage } from 'node:async_hooks'

const storage = new AsyncLocalStorage()

export function runWithRequestContext(req, callback) {
  const protocol = String(req?.protocol || 'http').trim() || 'http'
  const host = String(req?.get?.('host') || req?.headers?.host || '').trim()
  const baseUrl = host ? `${protocol}://${host}` : ''
  return storage.run({ baseUrl }, callback)
}

export function getRequestBaseUrl() {
  const store = storage.getStore()
  return String(store?.baseUrl || '').trim()
}
