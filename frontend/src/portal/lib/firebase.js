// Re-export the single shared Firebase app/auth used across the merged site.
export {
  firebaseApp,
  firebaseAuth,
  firebaseAnalytics,
  isFirebaseConfigured,
} from '../../lib/firebase.js'
