import { lazy, Suspense } from 'react'
import PortalPageLoader from '../components/PortalPageLoader.jsx'

// Each screen gets its own chunk so opening the dashboard does not download
// course, certificate, login, and faculty/institution code up front.
const UserDashboard = lazy(() => import('./components/UserDashboard.jsx'))
const CoursesPage = lazy(() => import('./components/CoursesPage.jsx'))
const CoursePage = lazy(() => import('./components/CoursePage.jsx'))
const CertificatePage = lazy(() => import('./components/CertificatePage.jsx'))
const EnrollmentSuccessPage = lazy(() => import('./components/EnrollmentSuccessPage.jsx'))
const MyLearningsPage = lazy(() => import('./components/MyLearningsPage.jsx'))
const LoginPage = lazy(() => import('./components/LoginPage.jsx'))
const RegisterPage = lazy(() => import('./components/RegisterPage.jsx'))
const ForgotPasswordPage = lazy(() => import('../components/ForgotPasswordPage.jsx'))
const NotFoundPage = lazy(() => import('../components/NotFoundPage.jsx'))
const PendingApprovalPage = lazy(() => import('./components/PendingApprovalPage.jsx'))
const RoleDashboard = lazy(() => import('../faculty/components/RoleDashboard.jsx'))
const InstitutionRoleDashboard = lazy(() => import('../institution/components/RoleDashboard.jsx'))

function renderRoute(pathname, courseMatch, certificateMatch, enrollmentMatch) {
  if (pathname === '/login') return <LoginPage />
  if (pathname === '/register') return <RegisterPage />
  if (pathname === '/forgot-password') return <ForgotPasswordPage />
  if (pathname === '/pending-approval') return <PendingApprovalPage />
  if (pathname === '/dashboard/faculty') {
    return (
      <RoleDashboard
        role="Faculty"
        portalId="faculty"
        portalLabel="Faculty Portal"
        learningLabel="My Learning"
      />
    )
  }
  if (pathname === '/dashboard/institutions-educators') {
    return (
      <InstitutionRoleDashboard
        role="Institutions and Educators"
        portalId="institutions-educators"
        portalLabel="Institutions & Educators Dashboard"
        learningLabel="My Institution"
      />
    )
  }
  if (pathname === '/courses') return <CoursesPage />
  if (courseMatch) return <CoursePage courseId={decodeURIComponent(courseMatch[1])} />
  if (certificateMatch) {
    return <CertificatePage courseId={decodeURIComponent(certificateMatch[1])} />
  }
  if (enrollmentMatch) {
    return <EnrollmentSuccessPage courseId={decodeURIComponent(enrollmentMatch[1])} />
  }
  if (pathname === '/my-learnings') return <MyLearningsPage />
  if (pathname === '/' || pathname === '/dashboard') return <UserDashboard />
  return <NotFoundPage />
}

export default function App() {
  const pathname = window.location.pathname.replace(/\/$/, '') || '/'
  const courseMatch = pathname.match(/^\/courses\/([^/]+)$/)
  const certificateMatch = pathname.match(/^\/certificate\/([^/]+)$/)
  const enrollmentMatch = pathname.match(/^\/enrollment-success\/([^/]+)$/)

  return (
    <Suspense
      fallback={<PortalPageLoader fullScreen label="Loading student portal..." />}
    >
      {renderRoute(pathname, courseMatch, certificateMatch, enrollmentMatch)}
    </Suspense>
  )
}
