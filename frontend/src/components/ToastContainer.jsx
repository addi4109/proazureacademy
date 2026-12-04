import { useEffect, useState } from 'react'
import { subscribeToasts, dismissToast } from '../lib/toast.js'

const TOAST_COLORS = {
  success: { bg: '#16a34a', border: '#15803d' },
  error: { bg: '#dc2626', border: '#b91c1c' },
  info: { bg: '#2563eb', border: '#1d4ed8' },
  warning: { bg: '#d97706', border: '#b45309' },
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([])

  useEffect(() => subscribeToasts(setToasts), [])

  return (
    <>
      <style>{`@keyframes proazure-toast-in { from { opacity: 0; transform: translateY(-12px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } } .proazure-toast { transition: opacity 0.2s ease, transform 0.2s ease; }`}</style>
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: 'fixed',
          top: '1rem',
          right: '1rem',
          zIndex: 10000,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.5rem',
          maxWidth: 'min(92vw, 380px)',
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => {
          const colors = TOAST_COLORS[toast.type] || TOAST_COLORS.info
          return (
            <div
              key={toast.id}
              role="status"
              className="proazure-toast"
              style={{
                pointerEvents: 'auto',
                background: colors.bg,
                borderLeft: `4px solid ${colors.border}`,
                color: '#fff',
                padding: '0.75rem 1rem',
                borderRadius: '0.625rem',
                boxShadow: '0 12px 30px rgba(0,0,0,0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem',
                animation: 'proazure-toast-in 0.25s ease-out',
                fontSize: '0.9rem',
                lineHeight: 1.4,
              }}
            >
              <span style={{ flex: 1 }}>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '1.1rem',
                  lineHeight: 1,
                  padding: 0,
                  opacity: 0.85,
                }}
              >
                ×
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}
