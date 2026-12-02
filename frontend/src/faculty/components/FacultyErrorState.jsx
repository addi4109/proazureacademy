export default function FacultyErrorState({
  title = 'We could not load this section',
  message = 'Check your connection and try again.',
  onRetry,
  compact = false,
}) {
  return (
    <div
      className={`faculty-error-state${compact ? ' faculty-error-state--compact' : ''}`}
      role="alert"
    >
      <span className="faculty-error-state__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5v5.5" />
          <path d="M12 16.5h.01" />
        </svg>
      </span>
      <h3>{title}</h3>
      <p>{message}</p>
      {onRetry ? (
        <button className="faculty-error-state__button" type="button" onClick={onRetry}>
          Try again
        </button>
      ) : null}
    </div>
  )
}
