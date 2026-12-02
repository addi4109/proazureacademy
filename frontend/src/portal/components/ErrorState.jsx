export default function ErrorState({
  title = 'We could not load this section',
  message = 'Check your connection and try again.',
  onRetry,
  retrying = false,
  compact = false,
}) {
  return (
    <div
      className={`portal-error-state${compact ? ' portal-error-state--compact' : ''}`}
      role="alert"
    >
      <span className="portal-error-state__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7.5v5.5" />
          <path d="M12 16.5h.01" />
        </svg>
      </span>
      <h2>{title}</h2>
      <p>{message}</p>
      {onRetry ? (
        <button className="portal-error-state__button" type="button" onClick={onRetry} disabled={retrying}>
          {retrying ? 'Retrying...' : 'Try again'}
        </button>
      ) : null}
    </div>
  )
}
