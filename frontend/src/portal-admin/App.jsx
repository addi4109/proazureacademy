import AdminLoginPage from './components/AdminLoginPage.jsx'
import AdminDashboard from './components/AdminDashboard.jsx'

export default function App() {
  const pathname = window.location.pathname.replace(/\/$/, '') || '/'
  return pathname === '/admin/login' ? <AdminLoginPage /> : <AdminDashboard />
}
