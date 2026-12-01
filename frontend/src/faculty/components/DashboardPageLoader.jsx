import LoadingSpinner from './LoadingSpinner.jsx'

export default function DashboardPageLoader({ label = 'Loading dashboard...' }) {
  return (
    <div className="dashboard-page-loader" role="status" aria-live="polite">
      <LoadingSpinner label={label} />
    </div>
  )
}
