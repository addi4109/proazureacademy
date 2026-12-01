import WebsiteApp from './WebsiteApp.jsx'
import PortalApp from './portal/App.jsx'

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

  if (isPortalRoute(pathname)) {
    return <PortalApp />
  }

  return <WebsiteApp />
}
