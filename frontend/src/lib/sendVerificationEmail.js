const API_BASE = '/api'

export async function sendVerificationEmail(user) {
  const idToken = await user.getIdToken()

  const response = await fetch(`${API_BASE}/auth/send-verification-email`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || 'Could not send verification email.')
  }

  return true
}
