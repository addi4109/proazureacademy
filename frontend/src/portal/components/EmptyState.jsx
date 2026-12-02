const ICONS = {
  courses: (
    <>
      <path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10l2 2h6.5A1.5 1.5 0 0 1 20 7.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" />
      <path d="M4 9h16" />
    </>
  ),
  learnings: (
    <>
      <path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z" />
      <path d="M7 10.5V15c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.5" />
      <path d="M21 8.5V14" />
    </>
  ),
  certificates: (
    <>
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.5 7 21l5-2.6 5 2.6-1.5-7.5" />
    </>
  ),
  sessions: (
    <>
      <rect x="2.5" y="5" width="14" height="14" rx="2" />
      <path d="m17 10 4-3v10l-4-3z" />
      <path d="M6.5 12h6" />
    </>
  ),
  notifications: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 4 4" />
    </>
  ),
  materials: (
    <>
      <path d="M5 4h9l5 5v11H5z" />
      <path d="M14 4v5h5" />
      <path d="M8 13h8M8 16h5" />
    </>
  ),
  records: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 8h8M8 12h8M8 16h5" />
    </>
  ),
  default: (
    <>
      <path d="M4 6h16v12H4z" />
      <path d="M4 10h16" />
      <path d="M8 14h4" />
    </>
  ),
}

function resolveIcon(icon) {
  if (!icon) return ICONS.default
  if (typeof icon !== 'string') return icon
  return ICONS[icon] || ICONS.default
}

// Shared empty-state. Same UI everywhere; full main container; centered card.
// Keeps sidebar/topbar intact (this only fills the content area).
export default function EmptyState({ title, message, eyebrow, children, icon, action, compact = false }) {
  return (
    <section
      className={`empty-state-page${compact ? ' empty-state-page--compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="empty-state-card">
        <span className="empty-state-card__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            {resolveIcon(icon)}
          </svg>
        </span>
        {eyebrow ? <span className="empty-state-card__eyebrow">{eyebrow}</span> : null}
        <h2 className="empty-state-card__title">{title}</h2>
        {message ? <p className="empty-state-card__message">{message}</p> : null}
        {action}
        {children}
      </div>
    </section>
  )
}
