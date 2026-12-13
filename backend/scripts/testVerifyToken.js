import '../config.js'
import { readFileSync } from 'node:fs'
import { verifyFirebaseIdToken } from '../lib/firebaseAdmin.js'
const token = readFileSync('C:/Users/adity/Desktop/idtoken.txt', 'utf8').trim()
try {
  const decoded = await verifyFirebaseIdToken(token, { requireEmailVerification: true })
  console.log('OK', decoded.uid, decoded.email)
} catch (e) {
  console.log('FAIL', e.code, e.message)
}
process.exit(0)
