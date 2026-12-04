import { useEffect, useState } from 'react'
import { subscribeToasts, dismissToast } from '../lib/toast.js'

const TOAST_META = {
  success: {
    color: '#22c55e',
    soft: 'rgba(34, 197, 94, 0.14)',
    icon: '✓',
    label: 'Success',
  },
  error: {
    color: '#ef4444',
    soft: 'rgba(239, 68, 68, 0.14)',
    icon: '!',
    label: 'Error',
  },
  info: {
    color: '#3b82f6',
    soft: 'rgba(59, 130, 246, 0.14)',
    icon: 'i',
    label: 'Info',
  },
  warning: {
    color: '#f59e0b',
    soft: 'rgba(245, 158, 11, 0.14)',
    icon: '!',
    label: 'Warning',
  },
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState([])

  useEffect(() => subscribeToasts(setToasts), [])

  return (
    <>
      <style>{`
        @keyframes proazure-toast-in {
          from { opacity: 0; transform: translate3d(24px, 0, 0) scale(0.96); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes proazure-toast-progress {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }
        .proazure-toast {
          transition: opacity 0.22s ease, transform 0.22s ease, box-shadow 0.22s ease;
          backdrop-filter: blur(18px) saturate(140%);
          -webkit-backdrop-filter: blur(18px) saturate(140%);
        }
        .proazure-toast:hover {
          transform: translateY(-1px);
          box-shadow: 0 22px 55px rgba(15, 23, 42, 0.22), 0 6px 16px rgba(15, 23, 42, 0.1);
        }
        .proazure-toast__close:hover {
          background: rgba(15, 23, 42, 0.06);
          color: #0f172a;
        }
        .proazure-toast__progress {
          transform-origin: left center;
          animation: proazure-toast-progress 3.5s linear forwards;
        }
      `}</style>
      <div
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: 'fixed',
          top: '1.25rem',
          right: '1.25rem',
          zIndex: 10000,
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
          maxWidth: 'min(92vw, 400px)',
          pointerEvents: 'none',
        }}
      >
        {toasts.map((toast) => {
          const meta = TOAST_META[toast.type] || TOAST_META.info
          return (
            <div
              key={toast.id}
              role="status"
              className="proazure-toast"
              style={{
                pointerEvents: 'auto',
                position: 'relative',
                overflow: 'hidden',
                background: 'rgba(255, 255, 255, 0.78)',
                border: '1px solid rgba(15, 23, 42, 0.08)',
                borderLeft: `3px solid ${meta.color}`,
                color: '#0f172a',
                padding: '0.875rem 1rem',
                borderRadius: '16px',
                boxShadow: '0 18px 45px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(15, 23, 42, 0.08)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                animation: 'proazure-toast-in 0.32s cubic-bezier(0.22, 1, 0.36, 1)',
                fontSize: '0.9rem',
                lineHeight: 1.45,
                fontWeight: 500,
              }}
            >
              <span
                aria-hidden="true"
                style={{
                  flexShrink: 0,
                  width: '1.875rem',
                  height: '1.875rem',
                  borderRadius: '50%',
                  background: meta.soft,
                  color: meta.color,
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '0.95rem',
                  fontWeight: 700,
                }}
              >
                {meta.icon}
              </span>
              <span style={{ flex: 1 }}>{toast.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="proazure-toast__close"
                style={{
                  flexShrink: 0,
                  background: 'transparent',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  width: '1.5rem',
                  height: '1.5rem',
                  borderRadius: '50%',
                  display: 'grid',
                  placeItems: 'center',
                  fontSize: '1.1rem',
                  lineHeight: 1,
                  padding: 0,
                  transition: 'background 0.18s ease, color 0.18s ease',
                }}
              >
                ×
              </button>
              <span
                aria-hidden="true"
                className="proazure-toast__progress"
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: 0,
                  height: '2px',
                  width: '100%',
                  background: `linear-gradient(90deg, ${meta.color}, ${meta.color}88)`,
                }}
              />
            </div>
          )
        })}
      </div>
    </>
  )
}
