import { lazy, Suspense } from 'react'
import PortalPageLoader from './components/PortalPageLoader.jsx'

const WebsiteApp = lazy(() => import('./WebsiteApp.jsx'))
const PortalApp = lazy(() => import('./portal/App.jsx'))

function normalize(pathname) {
  return pathname.replace(/\/$/, '') || '/'
}

// Routes owned by the merged student portal. Everything else renders the website.
function isPortalRoute(pathname) {
  const path = normalize(pathname)

  if (
    path === '/login' ||
    path === '/register' ||
    path === '/pending-approval' ||
    path === '/dashboard' ||
    path === '/my-learnings' ||
    path === '/courses' ||
    path === '/my-certificates'
  ) {
    return true
  }

  return (
    path.startsWith('/dashboard/') ||
    path.startsWith('/courses/') ||
    path.startsWith('/certificate/') ||
    path.startsWith('/enrollment-success/')
  )
}

export default function App() {
  const pathname = normalize(window.location.pathname)
  const isPortal = isPortalRoute(pathname)

  return (
    <Suspense
      fallback={
        <PortalPageLoader
          fullScreen
          label={isPortal ? 'Loading student portal...' : 'Loading website...'}
        />
      }
    >
      {isPortal ? <PortalApp /> : <WebsiteApp />}
    </Suspense>
  )
}
