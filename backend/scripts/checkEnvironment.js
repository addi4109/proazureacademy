import { config } from '../config.js'

const warnings = []

if (!config.adminMfaEncryptionKey) {
  if (process.env.NODE_ENV === 'production') {
    console.error('[security] ADMIN_MFA_ENCRYPTION_KEY is required in production.')
    process.exitCode = 1
  } else {
    warnings.push('ADMIN_MFA_ENCRYPTION_KEY is not set; MFA enrollment is disabled.')
  }
}

if (warnings.length) {
  for (const warning of warnings) console.warn(`[security] ${warning}`)
}

console.log('Environment configuration looks valid.')
