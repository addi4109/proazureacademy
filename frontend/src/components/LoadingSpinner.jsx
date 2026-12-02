export default function LoadingSpinner({ label = 'Loading...', compact = false }) {
  return (
    <div
      className={`loading-spinner${compact ? ' loading-spinner--compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="loading-spinner__circle" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
