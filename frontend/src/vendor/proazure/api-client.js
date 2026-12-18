export class ApiClientError extends Error {
  constructor(message, { status = 0, data = null } = {}) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
    this.data = data
  }
}

export function buildQuery(params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    query.set(key, String(value))
  }
  const serialized = query.toString()
  return serialized ? `?${serialized}` : ''
}

export function createApiClient({
  baseUrl = '/api',
  getToken = () => null,
  timeoutMs = 15000,
  fetchImplementation = globalThis.fetch,
} = {}) {
  if (typeof fetchImplementation !== 'function') {
    throw new Error('A fetch implementation is required.')
  }

  async function request(path, options = {}) {
    const { authToken, headers: optionHeaders, timeoutMs: optionTimeout, query, ...fetchOptions } = options
    const token = authToken || (await getToken())
    const headers = { ...(optionHeaders || {}) }

    if (token) headers.Authorization = `Bearer ${token}`

    // CSRF double-submit token (readable cookie) for cookie-authenticated requests.
    const csrfMatch = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]+)/)
    if (csrfMatch) headers['X-CSRF-Token'] = decodeURIComponent(csrfMatch[1])

    const controller = typeof AbortController === 'function' ? new AbortController() : null
    const timeout = optionTimeout ?? timeoutMs
    const timeoutId = controller && timeout
      ? setTimeout(() => controller.abort(), timeout)
      : null

    try {
      const response = await fetchImplementation(`${baseUrl}${path}${buildQuery(query)}`, {
        ...fetchOptions,
        headers,
        credentials: 'include',
        ...(controller ? { signal: controller.signal } : {}),
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new ApiClientError(data.error || `Request failed (${response.status})`, {
          status: response.status,
          data,
        })
      }

      return data
    } catch (error) {
      if (error?.name === 'AbortError') {
        throw new ApiClientError('Request timed out. Please try again.')
      }
      if (error instanceof TypeError) {
        throw new ApiClientError('Could not reach the server. Check your internet connection and try again.')
      }
      throw error
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
    }
  }

  return {
    request,
    get: (path, options = {}) => request(path, { ...options, method: 'GET' }),
    post: (path, body, options = {}) => request(path, {
      ...options,
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      body: JSON.stringify(body),
    }),
    put: (path, body, options = {}) => request(path, {
      ...options,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      body: JSON.stringify(body),
    }),
    delete: (path, options = {}) => request(path, { ...options, method: 'DELETE' }),
  }
}
