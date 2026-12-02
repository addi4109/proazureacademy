import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { config } from './config.js'
import { connectDatabase } from './mongo.js'
import apiRoutes from './routes/index.js'
import { errorMiddleware } from './middlewares/errorMiddleware.js'
import { logServerError } from './lib/redactedLogger.js'
import { apiNotFound } from './middlewares/notFound.middleware.js'
import { requestLogger } from './middlewares/requestLogger.middleware.js'
import { securityTelemetryMiddleware } from './middlewares/securityTelemetry.middleware.js'
import { requestIdMiddleware, securityHeaders } from './middlewares/securityHeaders.middleware.js'
import { corsMiddleware } from './middlewares/cors.middleware.js'
import { contentSecurityPolicy } from './middlewares/csp.middleware.js'
import { apiRateLimit } from './middlewares/rateLimit.middleware.js'
import { runLegacyMigrations } from './jobs/legacyMigrations.js'
import { ensureAdminAccountIndexes } from './models/adminAccountModel.js'
import { ensureAdminSessionIndexes } from './models/adminSessionModel.js'
import { ensureRateLimitIndexes } from './models/rateLimitModel.js'
import { ensureDataLifecycleIndexes } from './models/dataLifecycleJobModel.js'
import { ensureCertificateIndexes } from './models/certificatesModel.js'
import { ensureFileAuditIndexes } from './models/fileAuditModel.js'
import { ensureSecurityAuditIndexes } from './models/securityAuditEventModel.js'
import { startDataLifecycleWorker } from './jobs/dataLifecycleWorker.js'

const app = express()

app.disable('x-powered-by')
app.set('trust proxy', 1)
app.use(requestIdMiddleware)
app.use(securityHeaders)
app.use(corsMiddleware)
app.use(contentSecurityPolicy)
app.use(requestLogger)
app.use(securityTelemetryMiddleware)
app.use('/api', apiRateLimit)
app.use(express.json({ limit: '10mb' }))
app.use('/api', apiRoutes)

const distDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist')

if (fs.existsSync(distDirectory)) {
  app.use(express.static(distDirectory))
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next()
    res.sendFile(path.join(distDirectory, 'index.html'))
  })
}

app.use('/api', apiNotFound)
app.use(errorMiddleware)

connectDatabase()
  .then(async () => {
    await runLegacyMigrations()
    await Promise.all([
      ensureAdminSessionIndexes(),
      ensureAdminAccountIndexes(),
      ensureRateLimitIndexes(),
      ensureDataLifecycleIndexes(),
      ensureFileAuditIndexes(),
      ensureCertificateIndexes(),
      ensureSecurityAuditIndexes(),
    ])

    const { countAdminAccounts, migrateLegacyAdminAccount } = await import(
      './services/authService.js'
    )
    const migration = await migrateLegacyAdminAccount()
    if (migration.migrated) {
      console.warn(
        '[security] Migrated ADMIN_EMAIL/ADMIN_PASSWORD into an individual administrator account. Remove ADMIN_PASSWORD from the environment after verifying login.',
      )
    }
    if ((await countAdminAccounts()) === 0) {
      console.warn(
        '[security] No administrator accounts exist. Set the legacy bootstrap variables once or create an owner account before disabling administrator access.',
      )
    }

    app.listen(config.port, () => {
      console.log(`API listening on http://localhost:${config.port}`)
      startDataLifecycleWorker()
    })
  })
  .catch((error) => {
    logServerError('database_connection_failed', error)
    process.exit(1)
  })
