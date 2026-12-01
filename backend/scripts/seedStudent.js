import 'dotenv/config'
import dns from 'node:dns'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { isAbsolute, resolve } from 'node:path'
import { initializeApp, cert } from 'firebase-admin/app'
import { getAuth } from 'firebase-admin/auth'
import { MongoClient } from 'mongodb'

// Seed a verified, approved Student so the merged student-portal login can succeed.
// Usage: node scripts/seedStudent.js <email> <password> [name]

const [email, password, name = 'Student'] = process.argv.slice(2)

if (!email || !password) {
  console.error('Usage: node scripts/seedStudent.js <email> <password> [name]')
  process.exit(1)
}

if (process.env.DNS_SERVERS) {
  dns.setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean))
}

const backendRoot = fileURLToPath(new URL('..', import.meta.url))
const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_PATH || 'firebase-service-account.json'
const resolvedServiceAccount = isAbsolute(serviceAccountPath)
  ? serviceAccountPath
  : resolve(backendRoot, serviceAccountPath)
const serviceAccount = JSON.parse(readFileSync(resolvedServiceAccount, 'utf8'))

const app = initializeApp({ credential: cert(serviceAccount) })
const auth = getAuth(app)

const normalizedEmail = email.trim().toLowerCase()

let user
try {
  user = await auth.getUserByEmail(normalizedEmail)
  user = await auth.updateUser(user.uid, { password, emailVerified: true, disabled: false })
} catch {
  user = await auth.createUser({ email: normalizedEmail, password, emailVerified: true, displayName: name })
}

const mongo = new MongoClient(process.env.MONGODB_URI)
await mongo.connect()
const db = mongo.db(process.env.MONGODB_DB)
await db.collection('registrationApprovals').updateOne(
  { email: normalizedEmail, role: 'Student' },
  {
    $set: {
      email: normalizedEmail,
      name,
      role: 'Student',
      status: 'approved',
      active: true,
      firebaseUid: user.uid,
      accountId: `uid:${user.uid}`,
      updatedAt: new Date(),
    },
    $setOnInsert: { createdAt: new Date() },
  },
  { upsert: true },
)
await mongo.close()

console.log(`Seeded approved student: ${normalizedEmail} (uid ${user.uid})`)
process.exit(0)
