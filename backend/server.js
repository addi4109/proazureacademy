import { app } from './app.js'
import { config } from './config.js'
import { connectDatabase } from './database.js'
import { logServerError } from './lib/redactedLogger.js'
import { ensureAdminAccountIndexes } from './models/adminAccountModel.js'
import { ensureAdminSessionIndexes } from './models/adminSessionModel.js'
import { ensureRateLimitIndexes } from './models/rateLimitModel.js'
import { ensureDataLifecycleIndexes } from './models/dataLifecycleJobModel.js'
import { ensureCertificateIndexes } from './models/certificatesModel.js'
import { ensureFileAuditIndexes } from './models/fileAuditModel.js'
import { ensureLoginOtpIndexes } from './models/loginOtpModel.js'
import { ensureSecurityAuditIndexes } from './models/securityAuditEventModel.js'
import { startDataLifecycleWorker } from './jobs/dataLifecycleWorker.js'
import { startStudentGraduationWorker } from './jobs/studentGraduationWorker.js'

async function bootstrap() {
  await connectDatabase()
  await Promise.all([
    ensureAdminSessionIndexes(),
    ensureAdminAccountIndexes(),
    ensureRateLimitIndexes(),
    ensureDataLifecycleIndexes(),
    ensureFileAuditIndexes(),
    ensureCertificateIndexes(),
    ensureLoginOtpIndexes(),
    ensureSecurityAuditIndexes(),
  ])

  const { countAdminAccounts } = await import('./services/authService.js')
  if ((await countAdminAccounts()) === 0) {
    console.warn('[security] No administrator accounts exist. Create an owner account before enabling administrator access.')
  }

  app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port}`)
    startDataLifecycleWorker()
    startStudentGraduationWorker()
  })
}

bootstrap().catch((error) => {
  logServerError('database_connection_failed', error)
  process.exit(1)
})

export { app }
export default app
