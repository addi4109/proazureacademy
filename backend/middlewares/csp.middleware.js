import { config } from '../config.js'

function directive(name, sources) {
  const values = sources.map((source) => String(source).trim()).filter(Boolean)
  return values.length ? `${name} ${values.join(' ')}` : ''
}

export function buildContentSecurityPolicy(cspConfig = config.cspSources) {
  const directives = [
    "default-src 'self'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    directive('script-src', cspConfig.script || []),
    directive('style-src', cspConfig.style || []),
    directive('style-src-elem', cspConfig.style || []),
    "style-src-attr 'unsafe-inline'",
    directive('img-src', cspConfig.img || []),
    directive('font-src', cspConfig.font || []),
    directive('connect-src', cspConfig.connect || []),
    directive('frame-src', cspConfig.frame || []),
  ].filter(Boolean)

  const reportUri = String(config.cspReportUri || '').trim()
  // Avoid emitting a report-uri that cannot be reached (e.g. an HTTPS
  // localhost endpoint with no TLS server), which only creates console errors.
  if (reportUri && !/localhost|127\.0\.0\.1/i.test(reportUri)) {
    directives.push(`report-uri ${reportUri}`)
  }
  return `${directives.join('; ')};`
}

export function contentSecurityPolicy(req, res, next) {
  if (!config.cspEnabled) return next()

  const headerName = config.cspEnforce ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only'
  res.setHeader(headerName, buildContentSecurityPolicy(config.cspSources))
  return next()
}
