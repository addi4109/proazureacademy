import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { getIdTokenResult, signInWithCustomToken, signOut, onAuthStateChanged } from 'firebase/auth'
import App from './App.jsx'
import './styles.css'
import { firebaseAuth } from './lib/firebase.js'
import { saveUserRole, getUserRole, normalizeRole } from './lib/dashboardRoutes.js'

const HANDOFF_PORTAL = 'institutions-educators'
const HANDOFF_ROLE = 'Institutions and Educators'

async function consumePortalHandoff() {
  const handoff = window.__PROAZURE_HANDOFF__
  window.__PROAZURE_HANDOFF__ = null

  if (!handoff?.token || !handoff?.state || handoff.role !== HANDOFF_ROLE) return

  try {
    const result = await signInWithCustomToken(firebaseAuth, handoff.token)
    const user = result?.user
    if (!user) return

    const claims = (await getIdTokenResult(user)).claims || {}
    if (claims.handoff_state !== handoff.state || claims.handoff_portal !== HANDOFF_PORTAL) {
      await signOut(firebaseAuth)
      return
    }

    saveUserRole(user.email || '', HANDOFF_ROLE, user.uid)
  } catch {
    console.error('Portal sign-in handoff failed.')
    await signOut(firebaseAuth).catch(() => undefined)
  }
}

async function initializeAuth() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      unsubscribe()
      if (user) {
        const storedRole = getUserRole(user)
        if (storedRole === HANDOFF_ROLE || storedRole === 'Institutions and Educators') {
          saveUserRole(user.email || '', HANDOFF_ROLE, user.uid)
        }
      }
      resolve(user)
    })
  })
}

consumePortalHandoff().then(initializeAuth).finally(() => {
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
