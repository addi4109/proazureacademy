import { firebaseAuth } from './firebase.js'

const API_BASE = import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api'
const INSTITUTION_REGISTRATION_PATH = '/v1/notifications/institution-registration'

function instituteIdentifier(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128)
}

function getIdToken() {
  const user = firebaseAuth.currentUser
  if (!user) throw new Error('Login session is required.')
  return user.getIdToken()
}

export async function sendInstitutionRegistrationEmail({ name, email, role, instituteName }) {
  const token = await getIdToken()
  const response = await fetch(`${API_BASE}${INSTITUTION_REGISTRATION_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      name: String(name || '').trim(),
      instituteId: instituteIdentifier(instituteName),
      instituteName: String(instituteName || '').trim(),
    }),
  })

  if (!response.ok) throw new Error('Notification request failed.')

  return true
}
