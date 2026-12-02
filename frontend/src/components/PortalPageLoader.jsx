import LoadingSpinner from './LoadingSpinner.jsx'

// One loading treatment for every student portal page so switching screens
// always shows the same spinner in the same place.
export default function PortalPageLoader({
  label = 'Loading...',
  compact = false,
  fullScreen = false,
}) {
  return (
    <div
      className={`portal-page-loader${compact ? ' portal-page-loader--compact' : ''}${
        fullScreen ? ' portal-page-loader--screen' : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <LoadingSpinner label={label} />
    </div>
  )
}
