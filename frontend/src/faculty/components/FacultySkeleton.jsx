function Skeleton({ className = '' }) {
  return <span className={`faculty-skeleton ${className}`} aria-hidden="true" />
}

function Label({ label }) {
  return <span className="faculty-skeleton__label">{label}</span>
}

function CourseCards({ count, label }) {
  return (
    <div className="faculty-skeleton-grid" role="status" aria-busy="true">
      <Label label={label} />
      {Array.from({ length: count }, (_, index) => (
        <div className="faculty-skeleton-card" key={index}>
          <Skeleton className="faculty-skeleton__media" />
          <div className="faculty-skeleton-card__body">
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--short" />
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--title" />
            <Skeleton className="faculty-skeleton__line" />
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--medium" />
            <Skeleton className="faculty-skeleton__button" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function FacultyCourseGridSkeleton({ count = 4, label = 'Loading courses...' }) {
  return <CourseCards count={count} label={label} />
}

export function FacultySessionsSkeleton({ count = 3 }) {
  return <CourseCards count={count} label="Loading online sessions..." />
}

export function FacultyCertificatesSkeleton({ count = 2 }) {
  return (
    <div className="faculty-skeleton-grid faculty-skeleton-grid--certificates" role="status" aria-busy="true">
      <Label label="Loading certificates..." />
      {Array.from({ length: count }, (_, index) => (
        <div className="faculty-skeleton-card" key={index}>
          <Skeleton className="faculty-skeleton__certificate" />
          <div className="faculty-skeleton-card__body">
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--title" />
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--medium" />
            <Skeleton className="faculty-skeleton__line faculty-skeleton__line--short" />
            <Skeleton className="faculty-skeleton__button" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function FacultyDashboardSkeleton() {
  return (
    <div className="faculty-dashboard-skeleton" role="status" aria-busy="true">
      <Label label="Loading faculty dashboard..." />
      <div className="faculty-dashboard-skeleton__profile">
        <Skeleton className="faculty-skeleton__avatar" />
        <div className="faculty-dashboard-skeleton__copy">
          <Skeleton className="faculty-skeleton__line faculty-skeleton__line--title" />
          <Skeleton className="faculty-skeleton__line faculty-skeleton__line--short" />
          <Skeleton className="faculty-skeleton__line faculty-skeleton__line--medium" />
        </div>
      </div>
      <div className="faculty-dashboard-skeleton__stats">
        {Array.from({ length: 3 }, (_, index) => (
          <Skeleton className="faculty-skeleton__stat" key={index} />
        ))}
      </div>
      <Skeleton className="faculty-skeleton__line faculty-skeleton__line--title" />
      <CourseCards count={4} label="Loading faculty programs..." />
    </div>
  )
}
