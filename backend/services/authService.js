import crypto from 'node:crypto'
import { config } from '../config.js'
import { ObjectId } from '../lib/objectId.js'
import {
  adminAccounts,
  adminMfaChallenges,
  adminSetupTokens,
  isValidAdminRole,
  normalizeAdminEmail,
  permissionsForRole,
  sanitizeAdminPermissions,
  serializeAdminAccount,
} from '../models/adminAccountModel.js'
import { adminSessionsModel, hashAdminToken } from '../models/adminSessionModel.js'
import { recordSecurityEvent } from './securityAuditService.js'
import {
  buildTotpUri,
  decryptMfaSecret,
  encryptMfaSecret,
  generateOpaqueToken,
  generateRecoveryCodes,
  generateTotpSecret,
  hashOpaqueToken,
  isMfaEncryptionConfigured,
  matchRecoveryCode,
  verifyTotpCode,
} from './adminCryptoService.js'
import {
  getDummyAdminPasswordHash,
  hashAdminPassword,
  validateAdminPassword,
  verifyAdminPassword,
} from './adminPasswordService.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_MFA_CHALLENGE_ATTEMPTS = () => config.adminMfaMaxAttempts

function toObjectId(value) {
  if (value instanceof ObjectId) return value
  const text = String(value || '')
  return ObjectId.isValid(text) ? new ObjectId(text) : null
}

function emptyMfaState() {
  return {
    enabled: false,
    secretEncrypted: '',
    pendingSecretEncrypted: '',
    pendingCreatedAt: null,
    enrolledAt: null,
    recoveryCodeHashes: [],
    updatedAt: null,
  }
}

function statusError(code, status, extra = {}) {
  return { ok: false, code, status, ...extra }
}

export function createAdminAuthService({
  accounts = adminAccounts,
  sessions = adminSessionsModel,
  setupTokens = adminSetupTokens,
  mfaChallenges = adminMfaChallenges,
  now = () => Date.now(),
} = {}) {
  function currentDate() {
    return new Date(now())
  }

  async function findAccountById(accountId) {
    const id = toObjectId(accountId)
    if (!id) return null
    return accounts.findOne({ _id: id })
  }

  async function findAccountByEmail(email) {
    const normalized = normalizeAdminEmail(email)
    if (!normalized) return null
    return accounts.findOne({ email: normalized })
  }

  async function issueAdminToken(account, meta = {}) {
    const token = crypto.randomBytes(32).toString('base64url')
    const tokenHash = hashAdminToken(token)
    const createdAt = currentDate()
    const expiresAt = new Date(createdAt.getTime() + config.adminSessionTtlMs)

    await sessions.insertOne({
      _id: tokenHash,
      tokenHash,
      accountId: toObjectId(account._id),
      email: normalizeAdminEmail(account.email),
      role: String(account.role || ''),
      sessionVersion: Number(account.sessionVersion) || 0,
      createdAt,
      lastSeenAt: createdAt,
      expiresAt,
      createdIpHash: meta.ip ? hashOpaqueToken(String(meta.ip)) : '',
      userAgentHash: meta.userAgent ? hashOpaqueToken(String(meta.userAgent)) : '',
    })

    return token
  }

  async function getAdminSession(token) {
    if (!token) return null

    const tokenHash = hashAdminToken(token)
    const session = await sessions.findOne({ _id: tokenHash })
    if (!session) return null

    const expiresAt = session.expiresAt instanceof Date ? session.expiresAt : new Date(session.expiresAt)
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= now()) {
      await sessions.deleteOne({ _id: tokenHash })
      return null
    }

    const account = await findAccountById(session.accountId)
    if (
      !account ||
      account.status !== 'active' ||
      !account.passwordHash ||
      (Number(account.sessionVersion) || 0) !== (Number(session.sessionVersion) || 0)
    ) {
      await sessions.deleteOne({ _id: tokenHash })
      return null
    }

    return {
      sessionId: tokenHash,
      accountId: String(account._id),
      email: normalizeAdminEmail(account.email),
      displayName: String(account.displayName || ''),
      role: String(account.role || ''),
      permissions: Array.isArray(account.permissions) ? [...account.permissions] : [],
      mfaEnabled: account.mfa?.enabled === true,
      mfaRequired: account.mfaRequired === true,
      expiresAt,
    }
  }

  async function removeAdminSession(token) {
    if (!token) return
    await sessions.deleteOne({ _id: hashAdminToken(token) })
  }

  async function revokeAdminSessionsForEmail(email) {
    const normalized = normalizeAdminEmail(email)
    if (!normalized) return
    await sessions.deleteMany({ email: normalized })
  }

  async function revokeAdminSessionsForAccount(accountId, { exceptToken = '' } = {}) {
    const id = toObjectId(accountId)
    if (!id) return

    if (exceptToken) {
      await sessions.deleteMany({
        accountId: id,
        _id: { $ne: hashAdminToken(exceptToken) },
      })
      return
    }

    await sessions.deleteMany({ accountId: id })
  }

  async function rotateAdminSession(token, meta = {}) {
    const session = await getAdminSession(token)
    if (!session) return null

    const account = await findAccountById(session.accountId)
    if (!account) return null

    const nextToken = await issueAdminToken(account, meta)
    await removeAdminSession(token)
    return nextToken
  }

  async function registerFailedLogin(account) {
    const attemptedAt = currentDate()
    const firstFailedAt = account.firstFailedAt ? new Date(account.firstFailedAt) : null
    const staleWindow =
      !firstFailedAt ||
      !Number.isFinite(firstFailedAt.getTime()) ||
      attemptedAt.getTime() - firstFailedAt.getTime() > config.adminLoginWindowMs

    const failedLoginCount = staleWindow ? 1 : (Number(account.failedLoginCount) || 0) + 1
    const patch = {
      failedLoginCount,
      firstFailedAt: staleWindow ? attemptedAt : firstFailedAt,
      lastFailedAt: attemptedAt,
      updatedAt: attemptedAt,
    }

    let locked = false
    if (failedLoginCount >= config.adminLoginMaxAttempts) {
      locked = true
      patch.lockedUntil = new Date(attemptedAt.getTime() + config.adminLockoutMs)
      patch.failedLoginCount = 0
      patch.firstFailedAt = null
    }

    await accounts.updateOne({ _id: account._id }, { $set: patch })
    return { locked, failedLoginCount, lockedUntil: patch.lockedUntil || null }
  }

  async function resetLoginFailures(accountId) {
    await accounts.updateOne(
      { _id: accountId },
      {
        $set: {
          failedLoginCount: 0,
          firstFailedAt: null,
          lockedUntil: null,
          lastLoginAt: currentDate(),
          updatedAt: currentDate(),
        },
      },
    )
  }

  async function createMfaChallenge(account) {
    await mfaChallenges.deleteMany({ accountId: toObjectId(account._id) })
    const challengeToken = generateOpaqueToken()
    const tokenHash = hashOpaqueToken(challengeToken)
    const createdAt = currentDate()
    const expiresAt = new Date(createdAt.getTime() + config.adminMfaChallengeTtlMs)

    await mfaChallenges.insertOne({
      _id: tokenHash,
      accountId: toObjectId(account._id),
      attempts: 0,
      createdAt,
      expiresAt,
    })

    return { challengeToken, expiresAt }
  }

  async function authenticateAdmin({ email, password, meta = {} } = {}) {
    const normalized = normalizeAdminEmail(email)
    const account = await findAccountByEmail(normalized)
    const passwordHash = account?.passwordHash || (await getDummyAdminPasswordHash())
    const attemptedAt = now()

    if (
      account?.lockedUntil &&
      new Date(account.lockedUntil).getTime() > attemptedAt
    ) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((new Date(account.lockedUntil).getTime() - attemptedAt) / 1000),
      )
      return statusError('account_locked', 423, { retryAfterSeconds, account })
    }

    const passwordValid = await verifyAdminPassword(passwordHash, password)

    if (!account || !passwordValid) {
      const lock = account ? await registerFailedLogin(account) : { locked: false }

      if (lock.locked) {
        return statusError('account_locked', 423, {
          retryAfterSeconds: Math.max(1, Math.ceil(config.adminLockoutMs / 1000)),
          account,
          lockoutTriggered: true,
        })
      }

      return statusError('invalid_credentials', 401, { account })
    }

    if (account.status !== 'active' || !account.passwordHash) {
      return statusError('account_inactive', 403, { account })
    }

    if (account.mfaRequired && account.mfa?.enabled !== true) {
      return statusError('mfa_enrollment_required', 403, { account })
    }

    if (account.mfa?.enabled === true) {
      const challenge = await createMfaChallenge(account)
      return { ok: true, mfaRequired: true, account, ...challenge }
    }

    await resetLoginFailures(account._id)
    const token = await issueAdminToken(account, meta)
    return { ok: true, mfaRequired: false, token, account }
  }

  async function completeMfaLogin({ challengeToken, code, meta = {} } = {}) {
    if (!challengeToken) return statusError('mfa_challenge_invalid', 401)

    const tokenHash = hashOpaqueToken(challengeToken)
    const challenge = await mfaChallenges.findOne({ _id: tokenHash })
    if (!challenge) return statusError('mfa_challenge_invalid', 401)

    const expiresAt = new Date(challenge.expiresAt)
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= now()) {
      await mfaChallenges.deleteOne({ _id: tokenHash })
      return statusError('mfa_challenge_expired', 401)
    }

    const account = await findAccountById(challenge.accountId)
    if (!account || account.status !== 'active' || account.mfa?.enabled !== true) {
      await mfaChallenges.deleteOne({ _id: tokenHash })
      return statusError('mfa_challenge_invalid', 401)
    }

    if (account.lockedUntil && new Date(account.lockedUntil).getTime() > now()) {
      await mfaChallenges.deleteOne({ _id: tokenHash })
      return statusError('account_locked', 423, { account })
    }

    let verified = false
    let remainingRecoveryHashes = null

    try {
      const secret = decryptMfaSecret(account.mfa.secretEncrypted)
      verified = verifyTotpCode(secret, code, { at: now() })
    } catch {
      verified = false
    }

    if (!verified) {
      const matchedHash = matchRecoveryCode(code, account.mfa.recoveryCodeHashes)
      if (matchedHash) {
        verified = true
        remainingRecoveryHashes = (account.mfa.recoveryCodeHashes || []).filter(
          (hash) => hash !== matchedHash,
        )
      }
    }

    if (!verified) {
      const attempts = (Number(challenge.attempts) || 0) + 1
      const exhausted = attempts >= MAX_MFA_CHALLENGE_ATTEMPTS()

      if (exhausted) {
        await mfaChallenges.deleteOne({ _id: tokenHash })
      } else {
        await mfaChallenges.updateOne({ _id: tokenHash }, { $set: { attempts } })
      }

      return statusError('mfa_invalid', 401, {
        attemptsRemaining: Math.max(0, MAX_MFA_CHALLENGE_ATTEMPTS() - attempts),
      })
    }

    await mfaChallenges.deleteOne({ _id: tokenHash })

    if (remainingRecoveryHashes) {
      await accounts.updateOne(
        { _id: account._id },
        {
          $set: {
            'mfa.recoveryCodeHashes': remainingRecoveryHashes,
            updatedAt: currentDate(),
          },
        },
      )
    }

    await resetLoginFailures(account._id)
    const token = await issueAdminToken(account, meta)
    return { ok: true, token, account, usedRecoveryCode: Boolean(remainingRecoveryHashes) }
  }

  async function createSetupToken(accountId, { purpose, createdBy } = {}) {
    const accountKey = toObjectId(accountId)
    await setupTokens.deleteMany({ accountId: accountKey })

    const token = generateOpaqueToken()
    const tokenHash = hashOpaqueToken(token)
    const createdAt = currentDate()
    const expiresAt = new Date(createdAt.getTime() + config.adminSetupTokenTtlMs)

    await setupTokens.insertOne({
      _id: tokenHash,
      tokenHash,
      accountId: accountKey,
      purpose: String(purpose || 'invite'),
      createdBy: String(createdBy || ''),
      createdAt,
      expiresAt,
      usedAt: null,
    })

    return { token, expiresAt }
  }

  async function createAdminAccount(
    { email, displayName = '', role = 'admin', permissions, mfaRequired = false } = {},
    { createdBy = '' } = {},
  ) {
    const normalized = normalizeAdminEmail(email)
    if (!EMAIL_PATTERN.test(normalized)) {
      return statusError('invalid_email', 400)
    }
    if (!isValidAdminRole(role)) {
      return statusError('invalid_role', 400)
    }
    if (mfaRequired === true) {
      return statusError('mfa_required_before_enrollment', 400)
    }

    const existing = await findAccountByEmail(normalized)
    if (existing) return statusError('account_exists', 409)

    const createdAt = currentDate()
    const account = {
      _id: new ObjectId(),
      email: normalized,
      displayName: String(displayName || '').trim().slice(0, 120),
      passwordHash: '',
      passwordUpdatedAt: null,
      role,
      permissions: sanitizeAdminPermissions(permissions, role),
      status: 'invited',
      mfa: emptyMfaState(),
      mfaRequired: false,
      mustChangePassword: true,
      failedLoginCount: 0,
      firstFailedAt: null,
      lastFailedAt: null,
      lockedUntil: null,
      lastLoginAt: null,
      sessionVersion: 1,
      migratedFromEnv: false,
      createdAt,
      updatedAt: createdAt,
    }

    try {
      await accounts.insertOne(account)
    } catch (error) {
      if (error?.code === 11000) return statusError('account_exists', 409)
      throw error
    }

    const setup = await createSetupToken(account._id, {
      purpose: 'invite',
      createdBy,
    })

    return { ok: true, account, ...setup }
  }

  async function acceptAdminSetupToken({ token, password } = {}) {
    if (!token) return statusError('setup_token_invalid', 400)

    const tokenHash = hashOpaqueToken(token)
    const record = await setupTokens.findOne({ _id: tokenHash })
    if (!record) return statusError('setup_token_invalid', 400)

    const expiresAt = new Date(record.expiresAt)
    if (!Number.isFinite(expiresAt.getTime()) || expiresAt.getTime() <= now() || record.usedAt) {
      await setupTokens.deleteOne({ _id: tokenHash })
      return statusError('setup_token_expired', 400)
    }

    const account = await findAccountById(record.accountId)
    if (!account) {
      await setupTokens.deleteOne({ _id: tokenHash })
      return statusError('setup_token_invalid', 400)
    }

    const policyErrors = validateAdminPassword(password, { email: account.email })
    if (policyErrors.length) {
      return statusError('password_policy', 400, { errors: policyErrors })
    }

    const consumed = await setupTokens.updateOne(
      { _id: tokenHash, usedAt: null, expiresAt: { $gt: currentDate() } },
      { $set: { usedAt: currentDate() } },
    )
    if (!consumed.matchedCount) {
      return statusError('setup_token_invalid', 400)
    }

    const passwordHash = await hashAdminPassword(password)
    const updatedAt = currentDate()

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          passwordHash,
          passwordUpdatedAt: updatedAt,
          status: 'active',
          mustChangePassword: false,
          mfaRequired: false,
          failedLoginCount: 0,
          firstFailedAt: null,
          lastFailedAt: null,
          lockedUntil: null,
          updatedAt,
        },
        $inc: { sessionVersion: 1 },
      },
    )

    await setupTokens.deleteMany({ accountId: account._id })
    await revokeAdminSessionsForAccount(account._id)

    return {
      ok: true,
      account: await findAccountById(account._id),
      purpose: record.purpose,
    }
  }

  async function updateAdminAccount(
    accountId,
    { displayName, role, permissions, status, mfaRequired } = {},
    { actorId = '' } = {},
  ) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    const isSelf = String(account._id) === String(actorId)
    const patch = { updatedAt: currentDate() }
    let invalidateSessions = false

    if (displayName !== undefined) {
      patch.displayName = String(displayName || '').trim().slice(0, 120)
    }

    if (role !== undefined) {
      if (!isValidAdminRole(role)) return statusError('invalid_role', 400)
      if (isSelf && role !== account.role) return statusError('cannot_change_own_role', 409)
      if (role !== account.role) {
        patch.role = role
        if (permissions === undefined) patch.permissions = permissionsForRole(role)
        invalidateSessions = true
      }
    }

    if (permissions !== undefined) {
      patch.permissions = sanitizeAdminPermissions(
        permissions,
        role !== undefined ? role : account.role,
      )
      invalidateSessions = true
    }

    if (status !== undefined) {
      if (!['active', 'disabled'].includes(status)) return statusError('invalid_status', 400)
      if (isSelf && status === 'disabled') return statusError('cannot_disable_self', 409)
      if (status === 'active' && !account.passwordHash) {
        return statusError('password_not_set', 409)
      }
      if (status !== account.status) {
        patch.status = status
        invalidateSessions = true
      }
      if (status === 'disabled') {
        patch.sessionVersion = (Number(account.sessionVersion) || 0) + 1
      }
    }

    if (mfaRequired !== undefined) {
      if (mfaRequired === true && account.mfa?.enabled !== true) {
        return statusError('mfa_enrollment_required', 409)
      }
      patch.mfaRequired = mfaRequired === true
    }

    if (
      invalidateSessions &&
      (patch.sessionVersion === undefined) &&
      (patch.role !== undefined || patch.permissions !== undefined || patch.status !== undefined)
    ) {
      patch.sessionVersion = (Number(account.sessionVersion) || 0) + 1
    }

    if (
      (patch.role !== undefined && patch.role !== 'owner') ||
      (patch.status !== undefined && patch.status !== 'active')
    ) {
      if (account.role === 'owner' && account.status === 'active') {
        const activeOwners = await accounts.countDocuments({ role: 'owner', status: 'active' })
        if (activeOwners <= 1) {
          return statusError('last_owner_protected', 409)
        }
      }
    }

    await accounts.updateOne({ _id: account._id }, { $set: patch })

    if (invalidateSessions || patch.status === 'disabled') {
      await revokeAdminSessionsForAccount(account._id)
    }
    if (patch.status === 'disabled') {
      await setupTokens.deleteMany({ accountId: account._id })
      await mfaChallenges.deleteMany({ accountId: account._id })
    }

    return { ok: true, account: await findAccountById(account._id) }
  }

  async function listAdminAccounts() {
    return accounts.find({}).sort({ createdAt: 1 }).toArray()
  }

  async function countAdminAccounts() {
    return accounts.countDocuments({})
  }

  async function unlockAdminAccount(accountId) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          failedLoginCount: 0,
          firstFailedAt: null,
          lastFailedAt: null,
          lockedUntil: null,
          updatedAt: currentDate(),
        },
      },
    )

    return { ok: true, account: await findAccountById(account._id) }
  }

  async function resetAdminPassword({ accountId, actorId = '' } = {}) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    const setup = await createSetupToken(account._id, {
      purpose: 'recovery',
      createdBy: actorId,
    })
    const updatedAt = currentDate()

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          passwordHash: '',
          passwordUpdatedAt: null,
          status: 'invited',
          mustChangePassword: true,
          failedLoginCount: 0,
          firstFailedAt: null,
          lastFailedAt: null,
          lockedUntil: null,
          mfa: emptyMfaState(),
          mfaRequired: false,
          updatedAt,
        },
        $inc: { sessionVersion: 1 },
      },
    )

    await revokeAdminSessionsForAccount(account._id)
    await mfaChallenges.deleteMany({ accountId: account._id })

    return { ok: true, account: await findAccountById(account._id), ...setup }
  }

  async function changeAdminPassword({ accountId, currentPassword, newPassword, meta = {} } = {}) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    if (!(await verifyAdminPassword(account.passwordHash, currentPassword))) {
      return statusError('invalid_current_password', 401)
    }

    const policyErrors = validateAdminPassword(newPassword, { email: account.email })
    if (policyErrors.length) {
      return statusError('password_policy', 400, { errors: policyErrors })
    }

    if (String(currentPassword) === String(newPassword)) {
      return statusError('password_reuse', 400)
    }

    const passwordHash = await hashAdminPassword(newPassword)
    const updatedAt = currentDate()

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          passwordHash,
          passwordUpdatedAt: updatedAt,
          failedLoginCount: 0,
          firstFailedAt: null,
          lastFailedAt: null,
          lockedUntil: null,
          updatedAt,
        },
        $inc: { sessionVersion: 1 },
      },
    )

    await revokeAdminSessionsForAccount(account._id)
    await mfaChallenges.deleteMany({ accountId: account._id })
    const updatedAccount = await findAccountById(account._id)
    const token = await issueAdminToken(updatedAccount, meta)

    return { ok: true, token, account: updatedAccount }
  }

  async function startMfaEnrollment({ accountId, password } = {}) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    if (!(await verifyAdminPassword(account.passwordHash, password))) {
      return statusError('invalid_current_password', 401)
    }

    if (account.mfa?.enabled === true) return statusError('mfa_already_enabled', 409)
    if (!isMfaEncryptionConfigured()) return statusError('mfa_not_configured', 503)

    const secret = generateTotpSecret()
    const encrypted = encryptMfaSecret(secret)

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          'mfa.pendingSecretEncrypted': encrypted,
          'mfa.pendingCreatedAt': currentDate(),
          'mfa.updatedAt': currentDate(),
          updatedAt: currentDate(),
        },
      },
    )

    return {
      ok: true,
      secret,
      otpauthUri: buildTotpUri({ secret, email: account.email }),
    }
  }

  async function confirmMfaEnrollment({ accountId, code } = {}) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)
    if (account.mfa?.enabled === true) return statusError('mfa_already_enabled', 409)
    if (!account.mfa?.pendingSecretEncrypted) return statusError('mfa_enrollment_missing', 409)

    let secret
    try {
      secret = decryptMfaSecret(account.mfa.pendingSecretEncrypted)
    } catch {
      return statusError('mfa_not_configured', 503)
    }

    if (!verifyTotpCode(secret, code, { at: now() })) {
      return statusError('mfa_invalid', 401)
    }

    const recoveryCodes = generateRecoveryCodes()
    const enrolledAt = currentDate()

    await accounts.updateOne(
      { _id: account._id },
      {
        $set: {
          mfa: {
            enabled: true,
            secretEncrypted: account.mfa.pendingSecretEncrypted,
            pendingSecretEncrypted: '',
            pendingCreatedAt: null,
            enrolledAt,
            recoveryCodeHashes: recoveryCodes.map((item) => item.hash),
            updatedAt: enrolledAt,
          },
          updatedAt: enrolledAt,
        },
      },
    )

    return {
      ok: true,
      recoveryCodes: recoveryCodes.map((item) => item.code),
      account: await findAccountById(account._id),
    }
  }

  async function disableMfa({ accountId, password, code } = {}) {
    const account = await findAccountById(accountId)
    if (!account) return statusError('account_not_found', 404)

    if (!(await verifyAdminPassword(account.passwordHash, password))) {
      return statusError('invalid_current_password', 401)
    }

    if (account.mfaRequired === true) return statusError('mfa_required_by_policy', 409)
    if (account.mfa?.enabled !== true) return statusError('mfa_not_enabled', 409)

    let valid = false
    try {
      const secret = decryptMfaSecret(account.mfa.secretEncrypted)
      valid = verifyTotpCode(secret, code, { at: now() })
    } catch {
      valid = false
    }
    if (!valid) {
      valid = Boolean(matchRecoveryCode(code, account.mfa.recoveryCodeHashes))
    }
    if (!valid) return statusError('mfa_invalid', 401)

    await accounts.updateOne(
      { _id: account._id },
      { $set: { mfa: emptyMfaState(), updatedAt: currentDate() } },
    )

    return { ok: true, account: await findAccountById(account._id) }
  }

  async function migrateLegacyAdminAccount() {
    const email = normalizeAdminEmail(config.adminEmail)
    const password = String(config.adminPassword || '')
    if (!email || !password) return { migrated: false, reason: 'not_configured' }

    const existing = await findAccountByEmail(email)
    if (existing) return { migrated: false, reason: 'account_exists', account: existing }

    const activeOwners = await accounts.countDocuments({ role: 'owner', status: 'active' })
    if (activeOwners > 0) return { migrated: false, reason: 'owner_exists' }

    const passwordHash = await hashAdminPassword(password)
    if (validateAdminPassword(password, { email }).length) {
      console.warn(
        '[security] The migrated administrator password does not meet the current policy. Ask the administrator to change it after signing in.',
      )
    }
    const createdAt = currentDate()
    const account = {
      _id: new ObjectId(),
      email,
      displayName: 'Migrated Administrator',
      passwordHash,
      passwordUpdatedAt: createdAt,
      role: 'owner',
      permissions: permissionsForRole('owner'),
      status: 'active',
      mfa: emptyMfaState(),
      mfaRequired: false,
      mustChangePassword: true,
      failedLoginCount: 0,
      firstFailedAt: null,
      lastFailedAt: null,
      lockedUntil: null,
      lastLoginAt: null,
      sessionVersion: 1,
      migratedFromEnv: true,
      createdAt,
      updatedAt: createdAt,
    }

    try {
      await accounts.insertOne(account)
    } catch (error) {
      if (error?.code === 11000) return { migrated: false, reason: 'account_exists' }
      throw error
    }

    void recordSecurityEvent({
      category: 'admin',
      event: 'admin_legacy_migrated',
      outcome: 'success',
      targetType: 'admin_account',
      targetId: String(account._id),
      reasonCode: 'environment_seed',
    })

    return { migrated: true, account }
  }

  return {
    authenticateAdmin,
    completeMfaLogin,
    createAdminAccount,
    acceptAdminSetupToken,
    updateAdminAccount,
    listAdminAccounts,
    countAdminAccounts,
    unlockAdminAccount,
    resetAdminPassword,
    changeAdminPassword,
    startMfaEnrollment,
    confirmMfaEnrollment,
    disableMfa,
    migrateLegacyAdminAccount,
    issueAdminToken,
    getAdminSession,
    removeAdminSession,
    revokeAdminSessionsForEmail,
    revokeAdminSessionsForAccount,
    rotateAdminSession,
    findAccountById,
    serializeAdminAccount,
  }
}

const defaultService = createAdminAuthService()

export const {
  authenticateAdmin,
  completeMfaLogin,
  createAdminAccount,
  acceptAdminSetupToken,
  updateAdminAccount,
  listAdminAccounts,
  countAdminAccounts,
  unlockAdminAccount,
  resetAdminPassword,
  changeAdminPassword,
  startMfaEnrollment,
  confirmMfaEnrollment,
  disableMfa,
  migrateLegacyAdminAccount,
  issueAdminToken,
  getAdminSession,
  removeAdminSession,
  revokeAdminSessionsForEmail,
  revokeAdminSessionsForAccount,
  rotateAdminSession,
  findAccountById,
} = defaultService
