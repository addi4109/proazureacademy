import RoleDashboard from './components/RoleDashboard.jsx'
import InstitutionLoginPage from './components/InstitutionLoginPage.jsx'
import InstitutionRegisterPage from './components/InstitutionRegisterPage.jsx'
import InstitutePendingApprovalPage from './components/InstitutePendingApprovalPage.jsx'

export default function App() {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/'

  if (pathname === '/login') return <InstitutionLoginPage />
  if (pathname === '/register') return <InstitutionRegisterPage />
  if (pathname === '/pending-approval') return <InstitutePendingApprovalPage />

  return (
    <RoleDashboard
      role="Institutions and Educators"
      portalId="institutions-educators"
      portalLabel="Institutions & Educators Dashboard"
      learningLabel="My Institution"
    />
  )
}
