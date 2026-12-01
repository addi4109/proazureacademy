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
    directive('img-src', cspConfig.img || []),
    directive('font-src', cspConfig.font || []),
    directive('connect-src', cspConfig.connect || []),
    directive('frame-src', cspConfig.frame || []),
  ].filter(Boolean)

  if (config.cspReportUri) directives.push(`report-uri ${config.cspReportUri}`)
  return `${directives.join('; ')};`
}

export function contentSecurityPolicy(req, res, next) {
  if (!config.cspEnabled) return next()

  const headerName = config.cspEnforce ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only'
  res.setHeader(headerName, buildContentSecurityPolicy(config.cspSources))
  return next()
}
