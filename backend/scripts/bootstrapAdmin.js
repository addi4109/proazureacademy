import { connectDatabase } from '../database.js'
import { adminAccounts, ALL_ADMIN_PERMISSIONS } from '../models/adminAccountModel.js'
import { hashAdminPassword } from '../services/adminPasswordService.js'
import { ObjectId } from '../lib/objectId.js'

const email = String(process.env.ADMIN_EMAIL || process.argv[2] || '').trim().toLowerCase()
const password = String(process.env.ADMIN_PASSWORD || process.argv[3] || '')
const displayName = String(process.env.ADMIN_DISPLAY_NAME || 'Administrator').trim()

if (!email || !password) {
  console.error('Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/bootstrapAdmin.js')
  process.exit(1)
}

await connectDatabase()

const existing = await adminAccounts.findOne({ email })
const reset = process.env.RESET_PASSWORD === '1' || process.argv.includes('--reset')

if (existing && !reset) {
  console.error(`Admin account already exists for ${email}. Re-run with RESET_PASSWORD=1 to reset its password.`)
  process.exit(1)
}

if (existing && reset) {
  const passwordHash = await hashAdminPassword(password)
  await adminAccounts.updateOne(
    { _id: existing._id },
    { $set: { passwordHash, passwordUpdatedAt: new Date(), status: 'active', failedLoginCount: 0, lockedUntil: null, updatedAt: new Date() } },
  )
  console.log(`Reset password for admin account: ${email}`)
  console.log('Login at /admin/login (website) or /admin/portal/login (portal).')
  process.exit(0)
}

const now = new Date()
const passwordHash = await hashAdminPassword(password)

const account = {
  _id: new ObjectId(),
  email,
  displayName: displayName.slice(0, 120),
  passwordHash,
  passwordUpdatedAt: now,
  role: 'owner',
  permissions: [...ALL_ADMIN_PERMISSIONS],
  status: 'active',
  mfa: {
    enabled: false,
    secretEncrypted: '',
    pendingSecretEncrypted: '',
    pendingCreatedAt: null,
    enrolledAt: null,
    recoveryCodeHashes: [],
    updatedAt: null,
  },
  mfaRequired: true,
  mustChangePassword: false,
  failedLoginCount: 0,
  firstFailedAt: null,
  lastFailedAt: null,
  lockedUntil: null,
  lastLoginAt: null,
  sessionVersion: 1,
  createdAt: now,
  updatedAt: now,
}

await adminAccounts.insertOne(account)
console.log(`Created admin account: ${email}`)
console.log('Login at /admin/login (website) or /admin/portal/login (portal).')
console.log('You will be required to enroll MFA on first access.')
process.exit(0)