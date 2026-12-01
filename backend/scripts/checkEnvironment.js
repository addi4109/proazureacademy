import { config } from '../config.js'

const warnings = []

if (Boolean(config.adminEmail) !== Boolean(config.adminPassword)) {
  warnings.push('ADMIN_EMAIL and ADMIN_PASSWORD must both be set for legacy account migration.')
}

if (!config.adminMfaEncryptionKey) {
  warnings.push('ADMIN_MFA_ENCRYPTION_KEY is not set; MFA enrollment is disabled.')
}

if (warnings.length) {
  for (const warning of warnings) console.warn(`[security] ${warning}`)
}

console.log('Environment configuration looks valid.')
