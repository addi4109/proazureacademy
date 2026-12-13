import {
  acceptAdminSetupToken,
  authenticateAdmin,
  changeAdminPassword,
  completeMfaLogin,
  confirmMfaEnrollment,
  createAdminAccount,
  disableMfa,
  findAccountById,
  listAdminAccounts,
  removeAdminSession,
  resetAdminPassword,
  revokeAdminSessionsForAccount,
  rotateAdminSession,
  startMfaEnrollment,
  unlockAdminAccount,
  updateAdminAccount,
} from '../services/authService.js'
import { sanitizeAdminPermissions, serializeAdminAccount } from '../models/adminAccountModel.js'
import { config } from '../config.js'
import { clearCsrfToken, issueCsrfToken } from '../middlewares/csrf.middleware.js'
import { recordSecurityEventForRequest } from '../services/securityAuditService.js'

const ERROR_RESPONSES = {
  invalid_credentials: [401, 'Invalid admin email or password.'],
  account_locked: [423, 'Administrator account is temporarily locked. Try again later.'],
  account_inactive: [403, 'Administrator account is not active.'],
  mfa_enrollment_required: [
    403,
    'Multi-factor authentication must be enabled before this account can sign in.',
  ],
  mfa_challenge_invalid: [401, 'Verification challenge is invalid. Please sign in again.'],
  mfa_challenge_expired: [401, 'Verification challenge expired. Please sign in again.'],
  mfa_invalid: [401, 'Invalid verification code.'],
  mfa_not_configured: [503, 'Multi-factor authentication is not configured on the server.'],
  mfa_already_enabled: [409, 'Multi-factor authentication is already enabled.'],
  mfa_not_enabled: [409, 'Multi-factor authentication is not enabled.'],
  mfa_enrollment_missing: [409, 'Start multi-factor authentication enrollment first.'],
  mfa_required_by_policy: [
    409,
    'Multi-factor authentication is required for this account and cannot be disabled here.',
  ],
  invalid_current_password: [401, 'Current password is incorrect.'],
  password_reuse: [400, 'The new password must differ from the current password.'],
  password_policy: [400, 'Password does not meet the administrator password policy.'],
  invalid_email: [400, 'Enter a valid administrator email address.'],
  invalid_role: [400, 'Administrator role is not valid.'],
  invalid_status: [400, 'Administrator status is not valid.'],
  account_exists: [409, 'An administrator account with that email already exists.'],
  account_not_found: [404, 'Administrator account was not found.'],
  setup_token_invalid: [400, 'Setup link is invalid. Request a new one from an administrator.'],
  setup_token_expired: [400, 'Setup link expired. Request a new one from an administrator.'],
  cannot_change_own_role: [409, 'You cannot change your own administrator role.'],
  cannot_disable_self: [409, 'You cannot disable your own administrator account.'],
  last_owner_protected: [409, 'At least one active owner account must remain.'],
  password_not_set: [409, 'Set a password through a setup link before activating this account.'],
}

function requestMeta(req) {
  return {
    ip: String(req.ip || req.socket?.remoteAddress || ''),
    userAgent: String(req.get('user-agent') || ''),
  }
}

function targetAccount(account) {
  if (!account) return {}
  return {
    targetType: 'admin_account',
    targetId: String(account._id || account.id || ''),
  }
}

function auditAdmin(req, event, outcome, { reasonCode = '', account = null, email = '' } = {}) {
  void recordSecurityEventForRequest(req, {
    category: 'admin',
    event,
    outcome,
    reasonCode,
    ...(email ? { actor: { email } } : {}),
    ...targetAccount(account),
  })
}

function sendResultError(req, res, result) {
  const [status, error] = ERROR_RESPONSES[result.code] || [
    400,
    'Administrator request could not be completed.',
  ]

  if (status === 423) {
    const retryAfter = Math.max(1, Number(result.retryAfterSeconds) || 60)
    res.setHeader('Retry-After', String(retryAfter))
  }

  const body = {
    error,
    code: result.code,
    requestId: req.requestId,
  }
  if (Array.isArray(result.errors) && result.errors.length) {
    body.details = result.errors
  }

  return res.status(status).json(body)
}

function adminCookieAttributes() {
  const parts = [
    'HttpOnly',
    'Path=/',
    `SameSite=${config.adminCookieSameSite}`,
  ]
  if (config.cookieSecure) parts.push('Secure')
  return parts
}

function appendSetCookie(res, value) {
  const existing = typeof res.getHeader === 'function' ? res.getHeader('Set-Cookie') : undefined
  if (Array.isArray(existing)) {
    res.setHeader('Set-Cookie', [...existing, value])
  } else if (existing) {
    res.setHeader('Set-Cookie', [existing, value])
  } else {
    res.setHeader('Set-Cookie', value)
  }
}

function setAdminSessionCookie(res, token) {
  const maxAge = Number(config.adminSessionTtlMs) || 8 * 60 * 60 * 1000
  const parts = [
    `admin_session=${encodeURIComponent(token)}`,
    ...adminCookieAttributes(),
    `Max-Age=${Math.floor(maxAge / 1000)}`,
  ]
  appendSetCookie(res, parts.join('; '))
}

function clearAdminSessionCookie(res) {
  const parts = [
    'admin_session=',
    ...adminCookieAttributes(),
    'Max-Age=0',
  ]
  appendSetCookie(res, parts.join('; '))
}

export async function login(req, res, next) {
  const email = String(req.body?.email || '').trim()
  const password = String(req.body?.password || '')

  if (!email || !password) {
    auditAdmin(req, 'admin_login_failure', 'denied', {
      reasonCode: 'missing_credentials',
      email,
    })
    return res.status(400).json({
      error: 'Email and password are required.',
      requestId: req.requestId,
    })
  }

  try {
    const result = await authenticateAdmin({
      email,
      password,
      meta: requestMeta(req),
    })

    if (!result.ok) {
      const locked = result.code === 'account_locked'
      auditAdmin(req, locked ? 'admin_login_locked' : 'admin_login_failure', 'denied', {
        reasonCode: result.code,
        account: result.account,
        email,
      })
      return sendResultError(req, res, result)
    }

    if (result.mfaRequired) {
      auditAdmin(req, 'admin_mfa_challenge_issued', 'success', {
        reasonCode: 'mfa_required',
        account: result.account,
        email,
      })
      return res.json({
        mfaRequired: true,
        challengeToken: result.challengeToken,
        expiresAt: result.expiresAt,
        requestId: req.requestId,
      })
    }

    if (result.mfaEnrollmentRequired) {
      auditAdmin(req, 'admin_mfa_enrollment_required', 'success', {
        reasonCode: 'mfa_enrollment_required',
        account: result.account,
        email,
      })
      if (result.token) setAdminSessionCookie(res, result.token)
      const csrfToken = result.token ? issueCsrfToken(res) : ''
      return res.json({
        mfaEnrollmentRequired: true,
        token: result.token,
        csrfToken,
        account: serializeAdminAccount(result.account),
        requestId: req.requestId,
      })
    }

    auditAdmin(req, 'admin_login_success', 'success', {
      account: result.account,
      email,
    })
    if (result.token) setAdminSessionCookie(res, result.token)
    const csrfToken = result.token ? issueCsrfToken(res) : ''
    return res.json({
      token: result.token,
      csrfToken,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    auditAdmin(req, 'admin_login_failure', 'error', {
      reasonCode: 'token_issue_failed',
      email,
    })
    return next(error)
  }
}

export async function verifyMfa(req, res, next) {
  const challengeToken = String(req.body?.challengeToken || '').trim()
  const code = String(req.body?.code || '').trim()

  if (!challengeToken || !code) {
    return res.status(400).json({
      error: 'Verification code and challenge token are required.',
      requestId: req.requestId,
    })
  }

  try {
    const result = await completeMfaLogin({
      challengeToken,
      code,
      meta: requestMeta(req),
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_mfa_login_failure', 'denied', {
        reasonCode: result.code,
        account: result.account,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_mfa_login_success', 'success', {
      account: result.account,
      ...(result.usedRecoveryCode ? { reasonCode: 'recovery_code' } : {}),
    })
    if (result.token) setAdminSessionCookie(res, result.token)
    const csrfToken = result.token ? issueCsrfToken(res) : ''
    return res.json({
      token: result.token,
      csrfToken,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    auditAdmin(req, 'admin_mfa_login_failure', 'error', {
      reasonCode: 'verification_failed',
    })
    return next(error)
  }
}

export async function logout(req, res, next) {
  try {
    await removeAdminSession(req.adminToken)
    auditAdmin(req, 'admin_logout', 'success', {
      account: { _id: req.admin?.accountId },
      email: req.admin?.email,
    })
    clearAdminSessionCookie(res)
    clearCsrfToken(res)
    return res.json({ ok: true, requestId: req.requestId })
  } catch (error) {
    return next(error)
  }
}

export async function logoutAll(req, res, next) {
  try {
    await revokeAdminSessionsForAccount(req.admin.accountId)
    auditAdmin(req, 'admin_logout_all', 'success', {
      account: { _id: req.admin?.accountId },
      email: req.admin?.email,
    })
    clearAdminSessionCookie(res)
    clearCsrfToken(res)
    return res.json({ ok: true, requestId: req.requestId })
  } catch (error) {
    return next(error)
  }
}

export async function rotateSession(req, res, next) {
  try {
    const token = await rotateAdminSession(req.adminToken, requestMeta(req))
    if (!token) {
      return res.status(401).json({
        error: 'Admin session expired. Please log in again.',
        requestId: req.requestId,
      })
    }

    auditAdmin(req, 'admin_session_rotated', 'success', {
      account: { _id: req.admin.accountId },
      email: req.admin.email,
    })
    return res.json({ token, requestId: req.requestId })
  } catch (error) {
    return next(error)
  }
}

export async function me(req, res, next) {
  try {
    const account = await findAccountById(req.admin.accountId)
    if (!account) {
      return res.status(401).json({
        error: 'Admin session expired. Please log in again.',
        requestId: req.requestId,
      })
    }

    return res.json({
      admin: {
        accountId: String(account._id),
        email: account.email,
        displayName: account.displayName,
        role: account.role,
        permissions: account.permissions,
        mfaEnabled: account.mfa?.enabled === true,
        mfaRequired: account.mfaRequired === true,
      },
      account: serializeAdminAccount(account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function changePassword(req, res, next) {
  const currentPassword = String(req.body?.currentPassword || '')
  const newPassword = String(req.body?.newPassword || '')

  if (!currentPassword || !newPassword) {
    return res.status(400).json({
      error: 'Current and new passwords are required.',
      requestId: req.requestId,
    })
  }

  try {
    const result = await changeAdminPassword({
      accountId: req.admin.accountId,
      currentPassword,
      newPassword,
      meta: requestMeta(req),
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_password_change_failed', 'denied', {
        reasonCode: result.code,
        account: { _id: req.admin.accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_password_changed', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.json({
      ok: true,
      token: result.token,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function listAccounts(req, res, next) {
  try {
    const accounts = await listAdminAccounts()
    return res.json({
      accounts: accounts.map(serializeAdminAccount),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function createAccount(req, res, next) {
  const email = String(req.body?.email || '').trim()
  const displayName = String(req.body?.displayName || '').trim()
  const role = String(req.body?.role || 'admin').trim()
  const permissions = req.body?.permissions

  try {
    const result = await createAdminAccount(
      {
        email,
        displayName,
        role,
        permissions: permissions === undefined ? undefined : sanitizeAdminPermissions(permissions, role),
      },
      { createdBy: req.admin.accountId },
    )

    if (!result.ok) {
      auditAdmin(req, 'admin_account_created', 'denied', {
        reasonCode: result.code,
        email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_account_created', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.status(201).json({
      account: serializeAdminAccount(result.account),
      setupToken: result.token,
      setupExpiresAt: result.expiresAt,
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function acceptInvite(req, res, next) {
  const token = String(req.body?.token || '').trim()
  const password = String(req.body?.password || '')

  if (!token || !password) {
    return res.status(400).json({
      error: 'Setup token and new password are required.',
      requestId: req.requestId,
    })
  }

  try {
    const result = await acceptAdminSetupToken({ token, password })

    if (!result.ok) {
      auditAdmin(req, 'admin_setup_failed', 'denied', {
        reasonCode: result.code,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_setup_completed', 'success', {
      account: result.account,
      email: result.account?.email,
    })
    return res.json({
      ok: true,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function updateAccount(req, res, next) {
  const accountId = String(req.params?.id || '').trim()
  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const patch = {}

  if (body.displayName !== undefined) patch.displayName = body.displayName
  if (body.role !== undefined) patch.role = body.role
  if (body.permissions !== undefined) patch.permissions = body.permissions
  if (body.status !== undefined) patch.status = body.status
  if (body.mfaRequired !== undefined) patch.mfaRequired = body.mfaRequired === true

  try {
    const result = await updateAdminAccount(accountId, patch, {
      actorId: req.admin.accountId,
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_account_updated', 'denied', {
        reasonCode: result.code,
        account: { _id: accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    const disabled = result.account?.status === 'disabled'
    auditAdmin(req, disabled ? 'admin_account_disabled' : 'admin_account_updated', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.json({
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function resetAccountPassword(req, res, next) {
  const accountId = String(req.params?.id || '').trim()

  try {
    const result = await resetAdminPassword({
      accountId,
      actorId: req.admin.accountId,
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_password_reset', 'denied', {
        reasonCode: result.code,
        account: { _id: accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_password_reset', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.json({
      account: serializeAdminAccount(result.account),
      setupToken: result.token,
      setupExpiresAt: result.expiresAt,
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function unlockAccount(req, res, next) {
  const accountId = String(req.params?.id || '').trim()

  try {
    const result = await unlockAdminAccount(accountId)

    if (!result.ok) {
      auditAdmin(req, 'admin_account_unlocked', 'denied', {
        reasonCode: result.code,
        account: { _id: accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_account_unlocked', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.json({
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function enrollMfa(req, res, next) {
  const password = String(req.body?.password || '')

  try {
    const result = await startMfaEnrollment({
      accountId: req.admin.accountId,
      password,
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_mfa_enrollment_started', 'denied', {
        reasonCode: result.code,
        account: { _id: req.admin.accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_mfa_enrollment_started', 'success', {
      account: { _id: req.admin.accountId },
      email: req.admin.email,
    })
    return res.json({
      secret: result.secret,
      otpauthUri: result.otpauthUri,
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function confirmMfa(req, res, next) {
  const code = String(req.body?.code || '').trim()

  try {
    const result = await confirmMfaEnrollment({
      accountId: req.admin.accountId,
      code,
      meta: requestMeta(req),
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_mfa_enrolled', 'denied', {
        reasonCode: result.code,
        account: { _id: req.admin.accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_mfa_enrolled', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    if (result.token) setAdminSessionCookie(res, result.token)
    const csrfToken = result.token ? issueCsrfToken(res) : ''
    return res.json({
      ok: true,
      token: result.token,
      csrfToken,
      recoveryCodes: result.recoveryCodes,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}

export async function disableAccountMfa(req, res, next) {
  const password = String(req.body?.password || '')
  const code = String(req.body?.code || '').trim()

  try {
    const result = await disableMfa({
      accountId: req.admin.accountId,
      password,
      code,
    })

    if (!result.ok) {
      auditAdmin(req, 'admin_mfa_disabled', 'denied', {
        reasonCode: result.code,
        account: { _id: req.admin.accountId },
        email: req.admin.email,
      })
      return sendResultError(req, res, result)
    }

    auditAdmin(req, 'admin_mfa_disabled', 'success', {
      account: result.account,
      email: req.admin.email,
    })
    return res.json({
      ok: true,
      account: serializeAdminAccount(result.account),
      requestId: req.requestId,
    })
  } catch (error) {
    return next(error)
  }
}
