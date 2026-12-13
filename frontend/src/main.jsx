import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import ScrollToTop from './components/ScrollToTop.jsx'
import ToastContainer from './components/ToastContainer.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <>
        <App />
        <ScrollToTop />
        <ToastContainer />
      </>
    </ErrorBoundary>
  </StrictMode>,
)
