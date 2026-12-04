import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ScrollToTop from './components/ScrollToTop.jsx'
import ToastContainer from './components/ToastContainer.jsx'
import './styles.css'
import './admin/styles.css'
import './portal/styles.css'
import './faculty/styles.css'
import './institution/styles.css'
import './portal-admin/styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <>
      <App />
      <ScrollToTop />
      <ToastContainer />
    </>
  </StrictMode>,
)
