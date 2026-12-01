const configuredWebsiteUrl = String(import.meta.env.VITE_WEBSITE_URL || '').replace(/\/+$/, '')

export function getWebsiteHomeUrl() {
  if (configuredWebsiteUrl) return configuredWebsiteUrl
  if (import.meta.env.DEV) {
    return `${window.location.protocol}//${window.location.hostname}:3000`
  }
  return '/'
}

export function getWebsitePageUrl(path) {
  const base = getWebsiteHomeUrl()
  if (base === '/') return path
  return `${base}${path}`
}
