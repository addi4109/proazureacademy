import { normalizeRole } from './dashboardRoutes.js'

const PORTALS = {
  Student: { id: 'learner', envName: 'VITE_LEARNER_PORTAL_URL', devPort: 3004 },
  Faculty: { id: 'collaborator', envName: 'VITE_COLLABORATOR_PORTAL_URL', devPort: 3003 },
  'Institutions and Educators': {
    id: 'institutions-educators',
    envName: 'VITE_INSTITUTION_PORTAL_URL',
    devPort: 3002,
  },
}

function portalOrigin(portal) {
  const configured = String(import.meta.env[portal.envName] || '').replace(/\/+$/, '')
  if (configured) return configured
  if (import.meta.env.DEV) {
    return `${window.location.protocol}//${window.location.hostname}:${portal.devPort}`
  }
  return ''
}

export function getPortalUrlForRole(role) {
  const portal = PORTALS[normalizeRole(role)]
  if (!portal) return ''
  return portalOrigin(portal)
}

export function getPortalIdForRole(role) {
  return PORTALS[normalizeRole(role)]?.id || ''
}
