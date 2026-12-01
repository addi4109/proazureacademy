import UserDashboard from './components/UserDashboard.jsx'
import CoursesPage from './components/CoursesPage.jsx'
import CoursePage from './components/CoursePage.jsx'
import CertificatePage from './components/CertificatePage.jsx'
import EnrollmentSuccessPage from './components/EnrollmentSuccessPage.jsx'
import MyLearningsPage from './components/MyLearningsPage.jsx'
import LoginPage from './components/LoginPage.jsx'
import RegisterPage from './components/RegisterPage.jsx'
import PendingApprovalPage from './components/PendingApprovalPage.jsx'
import RoleDashboard from '../faculty/components/RoleDashboard.jsx'
import InstitutionRoleDashboard from '../institution/components/RoleDashboard.jsx'

export default function App() {
  const pathname = window.location.pathname.replace(/\/$/, '') || '/'
  const courseMatch = pathname.match(/^\/courses\/([^/]+)$/)
  const certificateMatch = pathname.match(/^\/certificate\/([^/]+)$/)
  const enrollmentMatch = pathname.match(/^\/enrollment-success\/([^/]+)$/)

  if (pathname === '/login') return <LoginPage />
  if (pathname === '/register') return <RegisterPage />
  if (pathname === '/pending-approval') return <PendingApprovalPage />
  if (pathname === '/dashboard/faculty') return <RoleDashboard role="Faculty" portalId="faculty" portalLabel="Faculty Portal" learningLabel="Courses" />
  if (pathname === '/dashboard/institutions-educators') return <InstitutionRoleDashboard role="Institutions and Educators" portalId="institutions-educators" portalLabel="Institutions & Educators Dashboard" learningLabel="My Institution" />
  if (pathname === '/courses') return <CoursesPage />
  if (courseMatch) return <CoursePage courseId={decodeURIComponent(courseMatch[1])} />
  if (certificateMatch) return <CertificatePage courseId={decodeURIComponent(certificateMatch[1])} />
  if (enrollmentMatch) return <EnrollmentSuccessPage courseId={decodeURIComponent(enrollmentMatch[1])} />
  if (pathname === '/my-learnings') return <MyLearningsPage />
  return <UserDashboard />
}
