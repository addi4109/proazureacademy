function normalize(value) {
  return String(value || '').trim().toLowerCase()
}

function readAccountId(req) {
  if (req.params?.accountId) return req.params.accountId

  const match = String(req.path || '').match(/^\/([^/?]+)/)
  if (!match) return ''

  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

export function requireSelfAccess(req, res, next) {
  const uid = normalize(req.firebaseUser?.uid)
  const email = normalize(req.firebaseUser?.email)
  const target = normalize(readAccountId(req))

  const allowed = [uid, `uid:${uid}`, email, `email:${email}`].filter(Boolean)

  if (!target || !allowed.includes(target)) {
    return res.status(403).json({ error: 'You can only access your own account.' })
  }

  return next()
}
