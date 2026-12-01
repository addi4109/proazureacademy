import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { signInWithCustomToken, onAuthStateChanged, signOut } from 'firebase/auth'
import App from './App.jsx'
import './styles.css'
import { firebaseAuth } from './lib/firebase.js'
import { saveUserRole, getUserRole } from './lib/dashboardRoutes.js'

async function consumePortalHandoff() {
  const rawHash = window.location.hash.replace(/^#/, '')
  if (!rawHash) return

  const params = new URLSearchParams(rawHash)
  const handoffToken = params.get('handoff')
  if (!handoffToken) return

  try {
    const { user } = await signInWithCustomToken(firebaseAuth, handoffToken)
    const role = params.get('role')
    if (role) saveUserRole(user.email || '', role, user.uid)
  } catch (error) {
    console.error('Portal sign-in handoff failed:', error?.code || error?.message || error)
  } finally {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
  }
}

async function initializeAuth() {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      unsubscribe()
      if (user) {
        const storedRole = getUserRole(user)
        if (storedRole && storedRole !== 'Student') {
          const role = storedRole === 'Faculty' ? 'Collaborator' : storedRole
          saveUserRole(user.email || '', role, user.uid)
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
