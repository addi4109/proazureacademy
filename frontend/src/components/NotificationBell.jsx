import { useCallback, useEffect, useRef, useState } from 'react'
import { firebaseAuth } from '../lib/firebase.js'
import { onAuthStateChanged } from 'firebase/auth'

import { API_BASE } from '@/lib/apiConfig.js'

const DANGEROUS_ACTION_LINK_TOKENS = ['javascript', 'data', 'vbscript', 'file', 'blob']

function normalizeActionLink(value) {
  const raw = String(value || '').trim()
  if (!raw) return null

  let decoded = raw
  for (let i = 0; i < 3; i += 1) {
    try {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    } catch {
      break
    }
  }

  const compact = decoded.toLowerCase().replace(/\s+/g, '')
  if (DANGEROUS_ACTION_LINK_TOKENS.some((token) => compact.includes(token))) {
    return null
  }

  if (raw.startsWith('/')) {
    if (raw.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(raw)) return null
    return raw
  }

  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    return null
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
  if (!parsed.hostname) return null
  return raw
}

async function getAuthToken() {
  const user = firebaseAuth.currentUser
  if (!user) throw new Error('Please log in again.')
  try {
    return await user.getIdToken()
  } catch (error) {
    if (error?.code === 'auth/id-token-expired' || error?.code === 'auth/user-token-expired') {
      return user.getIdToken(true)
    }
    throw error
  }
}

async function api(path, options = {}) {
  const token = await getAuthToken()
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Request failed.')
  return data
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(false)
  const [viewAll, setViewAll] = useState(false)
  const containerRef = useRef(null)

  const loadNotifications = useCallback(async () => {
    if (!firebaseAuth.currentUser) return
    setLoading(true)
    try {
      const data = await api('/notifications/mine')
      setNotifications(Array.isArray(data.notifications) ? data.notifications : [])
    } catch {
      // Keep the last known notifications on transient failures.
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      if (active && user) {
        loadNotifications()
      }
    })

    const interval = window.setInterval(() => {
      if (active && firebaseAuth.currentUser) {
        loadNotifications()
      }
    }, 30000)

    return () => {
      active = false
      unsubscribe()
      window.clearInterval(interval)
    }
  }, [loadNotifications])

  useEffect(() => {
    function handleClickOutside(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const unreadCount = notifications.filter((item) => !item.read).length

  async function handleMarkRead(id) {
    try {
      await api(`/notifications/${id}/read`, { method: 'PATCH' })
      setNotifications((current) =>
        current.map((item) => (item._id === id ? { ...item, read: true } : item)),
      )
    } catch {
      // ignore
    }
  }

  async function handleMarkAllRead() {
    try {
      await api('/notifications/read-all', { method: 'PATCH' })
      setNotifications((current) => current.map((item) => ({ ...item, read: true })))
    } catch {
      // ignore
    }
  }

  async function handleDelete(id) {
    try {
      await api(`/notifications/${id}/mine`, { method: 'DELETE' })
      setNotifications((current) => current.filter((item) => item._id !== id))
    } catch {
      // ignore
    }
  }

  const visibleNotifications = viewAll ? notifications : notifications.slice(0, 6)

  return (
    <div className="student-notification-bell" ref={containerRef}>
      <button
        type="button"
        className="student-notification-button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </svg>
        {unreadCount > 0 && <span className="student-notification-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="student-notifications-popover student-notifications-popover--panel">
          <div className="student-notifications-popover__header">
            <strong>Notifications</strong>
            <button type="button" onClick={handleMarkAllRead}>Mark all read</button>
          </div>
          <div className="student-notifications-popover__body">
            {loading && notifications.length === 0 ? (
              <p>You're all caught up. New updates will appear here.</p>
            ) : visibleNotifications.length ? (
              visibleNotifications.map((item) => (
                <article key={item._id} className={`student-notification-item${item.read ? '' : ' is-unread'}`}>
                  <div className="student-notification-item__top">
                    <strong>{item.title}</strong>
                    <button type="button" onClick={() => handleDelete(item._id)} aria-label="Delete notification">
                      ×
                    </button>
                  </div>
                  <p>{item.message}</p>
                  <div className="student-notification-item__meta">
                    <span>{item.category}</span>
                    <span>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</span>
                  </div>
                  <div className="student-notification-item__actions">
                    {!item.read && (
                      <button type="button" onClick={() => handleMarkRead(item._id)}>Mark read</button>
                    )}
                    {normalizeActionLink(item.actionLink) && (
                      <a href={normalizeActionLink(item.actionLink)} target="_blank" rel="noreferrer">Open</a>
                    )}
                  </div>
                </article>
              ))
            ) : (
              <p>You're all caught up. New updates will appear here.</p>
            )}
          </div>
          <div className="student-notifications-popover__footer">
            <button type="button" onClick={() => setViewAll((value) => !value)}>
              {viewAll ? 'Show fewer' : 'View all notifications'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
