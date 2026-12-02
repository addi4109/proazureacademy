function Skeleton({ className = '', style }) {
  return <span className={`portal-skeleton ${className}`} style={style} aria-hidden="true" />
}

function SkeletonLabel({ label }) {
  return <span className="portal-visually-hidden">{label}</span>
}

export function CourseGridSkeleton({ count = 6, label = 'Loading courses...' }) {
  return (
    <div className="portal-skeleton-grid" role="status" aria-busy="true">
      <SkeletonLabel label={label} />
      {Array.from({ length: count }, (_, index) => (
        <div className="portal-skeleton-card" key={index}>
          <Skeleton className="portal-skeleton__media" />
          <div className="portal-skeleton-card__body">
            <Skeleton className="portal-skeleton__line portal-skeleton__line--short" />
            <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
            <Skeleton className="portal-skeleton__line" />
            <Skeleton className="portal-skeleton__line portal-skeleton__line--medium" />
            <Skeleton className="portal-skeleton__button" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function LearningsSkeleton({ count = 4 }) {
  return <CourseGridSkeleton count={count} label="Loading your learnings..." />
}

export function CertificatesSkeleton({ count = 2 }) {
  return (
    <div className="portal-skeleton-grid portal-skeleton-grid--certificates" role="status" aria-busy="true">
      <SkeletonLabel label="Loading certificates..." />
      {Array.from({ length: count }, (_, index) => (
        <div className="portal-skeleton-card portal-skeleton-card--certificate" key={index}>
          <Skeleton className="portal-skeleton__certificate" />
          <div className="portal-skeleton-card__body">
            <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
            <Skeleton className="portal-skeleton__line portal-skeleton__line--medium" />
            <Skeleton className="portal-skeleton__line portal-skeleton__line--short" />
            <Skeleton className="portal-skeleton__button" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function SessionCardsSkeleton({ count = 3 }) {
  return <CourseGridSkeleton count={count} label="Loading online sessions..." />
}

export function DashboardSkeleton() {
  return (
    <div className="portal-dashboard-skeleton" role="status" aria-busy="true">
      <SkeletonLabel label="Loading dashboard..." />
      <div className="portal-dashboard-skeleton__profile">
        <Skeleton className="portal-skeleton__avatar" />
        <div className="portal-dashboard-skeleton__profile-copy">
          <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
          <Skeleton className="portal-skeleton__line portal-skeleton__line--short" />
          <Skeleton className="portal-skeleton__line portal-skeleton__line--medium" />
        </div>
      </div>
      <div className="portal-dashboard-skeleton__stats">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton className="portal-skeleton__stat" key={index} />
        ))}
      </div>
      <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
      <CourseGridSkeleton count={4} label="Loading dashboard programs..." />
    </div>
  )
}

export function CourseDetailSkeleton() {
  return (
    <div className="portal-course-skeleton" role="status" aria-busy="true">
      <SkeletonLabel label="Opening course..." />
      <Skeleton className="portal-skeleton__hero" />
      <div className="portal-course-skeleton__layout">
        <div className="portal-course-skeleton__sidebar">
          <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton className="portal-skeleton__line" key={index} />
          ))}
        </div>
        <div className="portal-course-skeleton__content">
          <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
          <Skeleton className="portal-skeleton__line" />
          <Skeleton className="portal-skeleton__line" />
          <Skeleton className="portal-skeleton__line portal-skeleton__line--medium" />
          <Skeleton className="portal-skeleton__video" />
          <Skeleton className="portal-skeleton__line" />
          <Skeleton className="portal-skeleton__line portal-skeleton__line--medium" />
        </div>
      </div>
    </div>
  )
}

export function CertificateSkeleton() {
  return (
    <div className="portal-certificate-skeleton" role="status" aria-busy="true">
      <SkeletonLabel label="Loading certificate..." />
      <Skeleton className="portal-skeleton__line portal-skeleton__line--title" />
      <Skeleton className="portal-skeleton__certificate" />
    </div>
  )
}
