// Shared empty-state. Same UI everywhere; full main container; centered card.
// Keeps sidebar/topbar intact (this only fills the content area).
export default function EmptyState({ title, message, eyebrow, children, icon }) {
  return (
    <section className="empty-state-page" role="status" aria-live="polite">
      <div className="empty-state-card">
        <span className="empty-state-card__icon" aria-hidden="true">
          {icon || (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z" />
              <path d="M7 10.5V15c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.5" />
              <path d="M21 8.5V14" />
            </svg>
          )}
        </span>
        {eyebrow ? <span className="empty-state-card__eyebrow">{eyebrow}</span> : null}
        <h2 className="empty-state-card__title">{title}</h2>
        {message ? <p className="empty-state-card__message">{message}</p> : null}
        {children}
      </div>
    </section>
  )
}
