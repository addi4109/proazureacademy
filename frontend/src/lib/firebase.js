import { initializeApp } from 'firebase/app'
import { getAnalytics } from 'firebase/analytics'
import { getAuth } from 'firebase/auth'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAIsCbwRCxTuJgapyINxRvLr5_hMMP8ayM',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'proazure-academy.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'proazure-academy',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'proazure-academy.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '362182022923',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:362182022923:web:944a6df17cb11dc1daf40e',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-KZDZ03E6X3',
}

const requiredConfigKeys = ['apiKey', 'authDomain', 'projectId', 'appId']
const missingConfigKeys = requiredConfigKeys.filter((key) => !firebaseConfig[key])

export const isFirebaseConfigured = missingConfigKeys.length === 0

if (!isFirebaseConfigured) {
  console.warn(
    `[firebase] Missing ${missingConfigKeys
      .map((key) => `VITE_FIREBASE_${key.replace(/[A-Z]/g, (char) => `_${char}`).toUpperCase()}`)
      .join(', ')}. Add them to apps/website/.env; login and registration stay unavailable until then.`,
  )
}

export const firebaseApp = isFirebaseConfigured ? initializeApp(firebaseConfig) : null
export const firebaseAuth = firebaseApp ? getAuth(firebaseApp) : { currentUser: null }
export const firebaseAnalytics = firebaseApp ? getAnalytics(firebaseApp) : null
