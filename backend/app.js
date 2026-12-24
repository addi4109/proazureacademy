import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import compression from 'compression'
import { config } from './config.js'
import apiRoutes from './routes/index.js'
import { errorMiddleware } from './middlewares/errorMiddleware.js'
import { logServerError } from './lib/redactedLogger.js'
import { apiNotFound } from './middlewares/notFound.middleware.js'
import { requestLogger } from './middlewares/requestLogger.middleware.js'
import { securityTelemetryMiddleware } from './middlewares/securityTelemetry.middleware.js'
import { requestIdMiddleware, securityHeaders } from './middlewares/securityHeaders.middleware.js'
import { corsMiddleware } from './middlewares/cors.middleware.js'
import { contentSecurityPolicy } from './middlewares/csp.middleware.js'
import { csrfProtection } from './middlewares/csrf.middleware.js'
import { apiRateLimit, imageRateLimit } from './middlewares/rateLimit.middleware.js'
import { runWithRequestContext } from './lib/requestContext.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.set('trust proxy', config.trustProxy)
  app.use((req, res, next) => runWithRequestContext(req, next))
  app.use(requestIdMiddleware)
  app.use(securityHeaders)
  // Never let CloudFront (or another proxy) cache API responses. A cached
  // response without the per-origin CORS headers causes browser CORS errors.
  // Public read routes override this with their own Cache-Control header.
  app.use('/api', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store')
    next()
  })
  app.use(corsMiddleware)
  app.use(compression())
  app.use(contentSecurityPolicy)
  app.use(requestLogger)
  app.use(securityTelemetryMiddleware)
  app.use('/api', (req, res, next) => {
    if (req.path === '/images' || req.path.startsWith('/images/')) return next()
    return apiRateLimit(req, res, next)
  })
  app.use('/api/images', imageRateLimit)
  app.use(csrfProtection)
  app.use(express.json({ limit: '10mb' }))
  app.use('/api', apiRoutes)

  const moduleDir = path.dirname(fileURLToPath(import.meta.url))
  const distCandidates = [
    path.resolve(moduleDir, 'public'),
    path.resolve(moduleDir, 'dist'),
    path.resolve(moduleDir, '../frontend/dist'),
    path.resolve(process.cwd(), 'public'),
    path.resolve(process.cwd(), 'dist'),
    path.resolve(process.cwd(), 'frontend/dist'),
  ]
  const distDirectory = distCandidates.find((candidate) => fs.existsSync(path.join(candidate, 'index.html')))

  if (distDirectory) {
    app.use(express.static(distDirectory))
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
      res.sendFile(path.join(distDirectory, 'index.html'))
    })
  }

  app.post('/api/csp-report', (req, res) => res.status(204).end())
  app.use('/api', apiNotFound)
  app.use(errorMiddleware)

  return app
}

export const app = createApp()

export default app
