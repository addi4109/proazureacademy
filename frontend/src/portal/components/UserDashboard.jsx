import { useCallback, useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import defaultProfileImage from '../assets/default-profile.svg'
import proazureLogo from '../assets/Proazure Academy Logo.png'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import UserProfilePage from './UserProfilePage.jsx'
import HelpPage from '../../components/HelpPage.jsx'
import NotificationBell from '../../components/NotificationBell.jsx'
import StudentCoursesPage from './StudentCoursesPage.jsx'
import OnlineSessionsPage from './OnlineSessionsPage.jsx'
import TrainingProgramsEmpty from './TrainingProgramsEmpty.jsx'
import MyCertificatesPage from './MyCertificatesPage.jsx'
import EmptyState from './EmptyState.jsx'
import ErrorState from './ErrorState.jsx'
import { DashboardSkeleton } from './PortalSkeleton.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { syncAllCertificates } from '../lib/certificates.js'
import { writeTabData } from '../../lib/tabDataCache.js'
import {
  fetchAssignedCourses,
  fetchRegistrationStatus,
  loadProfileFromDb,
  registerForCourse,
  saveProfileRoleToDb,
  syncLearningState,
} from '../lib/executiveTeam.js'
import {
  getDashboardPathForRole,
  getUserRole,
  normalizeRole,
  saveUserRole,
} from '../../lib/dashboardRoutes.js'
import {
  getAccountId,
  getTabFromUrl,
  hasShownProfilePrompt,
  loadUserProfile,
  markProfilePromptShown,
  saveUserActiveTab,
  saveUserProfile,
  setTabInUrl,
} from '../../lib/userData.js'

function normalizeCertificates(value) {
  const source = Array.isArray(value) ? value : value?.certificates || value
  if (Array.isArray(source)) return source.filter(Boolean)
  return Object.values(source || {}).filter(Boolean)
}

function getCompletionPercentage(course, progress) {
  const chapterCount =
    Array.isArray(course?.chapterDetails) && course.chapterDetails.length
      ? course.chapterDetails.length
      : Number(course?.chapters) || 0
  if (!chapterCount) return 0

  if (typeof progress === 'number' && Number.isFinite(progress)) {
    return Math.max(0, Math.min(100, Math.round(progress)))
  }

  if (!progress || typeof progress !== 'object') return 0

  const reported = Number(progress.percentage ?? progress.completion)
  if (Number.isFinite(reported)) return Math.max(0, Math.min(100, Math.round(reported)))

  const completed = Array.isArray(progress.completedChapters) ? progress.completedChapters.length : 0
  return Math.min(100, Math.round((completed / chapterCount) * 100))
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

function LearningsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 6.5C10.6 5.4 8.8 5 6.5 5H4v13h2.5c2.3 0 4.1.4 5.5 1.5 1.4-1.1 3.2-1.5 5.5-1.5H20V5h-2.5c-2.3 0-4.1.4-5.5 1.5Z" />
      <path d="M12 6.5V19" />
    </svg>
  )
}

function TrainingIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h16v14H4z" />
      <path d="M8 9h8M8 13h5" />
      <path d="m15.5 16 1.5 1.5 2.5-3" />
    </svg>
  )
}

function CoursesIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 9h18" />
      <path d="M8 13h3" />
      <path d="M8 16h7" />
    </svg>
  )
}

function OnlineSessionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.5" y="5" width="14" height="14" rx="2" />
      <path d="m17 10 4-3v10l-4-3z" />
      <path d="M6.5 12h6" />
    </svg>
  )
}

function CertificateIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.5 7 21l5-2.6 5 2.6-1.5-7.5" />
      <path d="m9.4 9 1.8 1.8 3.4-3.5" />
    </svg>
  )
}

function ProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21v-1.5A5.5 5.5 0 0 1 9.5 14h5A5.5 5.5 0 0 1 20 19.5V21" />
    </svg>
  )
}

function HelpIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-0.7 0.4-1 0.9-1 1.7" />
      <path d="M12 17h0.01" />
    </svg>
  )
}

const tabs = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { id: 'my-learnings', label: 'My Learnings', Icon: LearningsIcon },
  { id: 'courses', label: 'Courses', Icon: CoursesIcon },
  { id: 'online-session', label: 'Online Session', Icon: OnlineSessionIcon },
  { id: 'my-certificate', label: 'My Certificate', Icon: CertificateIcon },
  { id: 'profile', label: 'Profile', Icon: ProfileIcon },
  { id: 'help', label: 'Help', Icon: HelpIcon },
]

function getInitialTab() {
  const urlTab = getTabFromUrl(tabs.map((tab) => tab.id))
  return urlTab || 'dashboard'
}

function getStoredRole(user) {
  return getUserRole(user)
}

export default function UserDashboard() {
  const [user, setUser] = useState(firebaseAuth.currentUser)
  const [activeTab, setActiveTab] = useState(getInitialTab)
  const [role, setRole] = useState(() => getStoredRole(firebaseAuth.currentUser))
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [allCourses, setAllCourses] = useState([])
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [coursesError, setCoursesError] = useState('')
  const [profileLoading, setProfileLoading] = useState(true)
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([])
  const [enrollingCourseId, setEnrollingCourseId] = useState(null)
  const [progressByCourseId, setProgressByCourseId] = useState({})
  const [profile, setProfile] = useState(() => loadUserProfile(firebaseAuth.currentUser))
  const [certificateCount, setCertificateCount] = useState(0)
  const [coursesReloadKey, setCoursesReloadKey] = useState(0)
  const handleCertificatesChange = useCallback((count) => setCertificateCount(count), [])

  function refreshServerState(currentUser) {
    if (!currentUser) {
      setEnrolledCourseIds([])
      setProgressByCourseId({})
      setCertificateCount(0)
      return
    }

    syncLearningState(currentUser)
      .then((learning) => {
        const ids = Array.isArray(learning?.enrolledCourseIds)
          ? learning.enrolledCourseIds.map(String)
          : []
        setEnrolledCourseIds(ids)
        setProgressByCourseId(learning?.progressByCourseId || {})
      })
      .catch(() => {})

    syncAllCertificates(currentUser)
      .then((certificates) => {
        const certificateList = normalizeCertificates(certificates)
        setCertificateCount(certificateList.length)
        // Reuse this result when the certificates tab opens instead of
        // fetching every certificate again.
        writeTabData('portal-certificates', { certificates: certificateList }, currentUser)
      })
      .catch(() => {})
  }

  useEffect(() => {
    let active = true

    async function resolveRole() {
      const currentUser = firebaseAuth.currentUser
      const storedRole = getUserRole(currentUser)
      if (normalizeRole(storedRole) !== 'Student') {
        if (active) window.location.replace(getDashboardPathForRole(storedRole))
        return
      }

      // localStorage may be missing or stale; resolve the real role from the backend.
      try {
        const result = await fetchRegistrationStatus()
        const resolvedRole = normalizeRole(result?.approval?.role)
        if (active && resolvedRole && resolvedRole !== 'Student') {
          saveUserRole(currentUser?.email || '', resolvedRole, currentUser?.uid || '')
          window.location.replace(getDashboardPathForRole(resolvedRole))
        }
      } catch {
        // Keep the student view if role resolution fails.
      }
    }

    resolveRole()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const currentUser = firebaseAuth.currentUser
    if (!currentUser || normalizeRole(getUserRole(currentUser)) !== 'Student') return undefined

    let active = true

    async function verifyApproval() {
      try {
        const result = await fetchRegistrationStatus({
          email: currentUser.email || '',
          role: 'Student',
          name: currentUser.displayName || '',
          firebaseUid: currentUser.uid,
        })
        if (active && result?.approval?.instituteId) {
          setProfile((current) => ({
            ...current,
            instituteId: result.approval.instituteId || current.instituteId || '',
            instituteName: result.approval.instituteName || current.instituteName || '',
          }))
        }
        if (active && result?.status !== 'approved') {
          window.location.replace('/pending-approval')
        }
      } catch {
        if (active) window.location.replace('/pending-approval')
      }
    }

    verifyApproval()
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!user) return undefined

    let active = true
    setCoursesLoading(true)

    async function loadUserCourses() {
      try {
        const data = await fetchAssignedCourses(role, user)
        if (active) {
          setAllCourses(data.courses || [])
          setCoursesError(data.reason || '')
        }
      } catch (requestError) {
        if (active) setAllCourses([])
        if (active) setCoursesError(requestError?.message || 'Could not load courses.')
      } finally {
        if (active) setCoursesLoading(false)
      }
    }

    loadUserCourses()
    return () => {
      active = false
    }
  }, [role, user, coursesReloadKey])

  function handleCoursesRetry() {
    setCoursesReloadKey((key) => key + 1)
  }

  useEffect(() => {
    saveUserProfile(profile, user)
  }, [profile, user])

  useEffect(() => {
    if (!user) return

    setProfile((current) => ({
      ...current,
      name: current.name || user.displayName || '',
      email: user.email || '',
    }))
  }, [user])

  useEffect(() => {
    return onAuthStateChanged(firebaseAuth, (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }

      if (!currentUser.emailVerified) {
        window.location.replace('/verify-email')
        return
      }

      setUser(currentUser)
      setRole(normalizeRole(getUserRole(currentUser)))
      refreshServerState(currentUser)
      saveProfileRoleToDb(getAccountId(currentUser), getUserRole(currentUser)).catch(() => {})

      setProfileLoading(true)
      loadProfileFromDb(getAccountId(currentUser))
        .then((savedProfile) => {
          if (!savedProfile) return
          if (savedProfile.active === false) {
            signOut(firebaseAuth).finally(() => window.location.replace('/login'))
            return
          }
          setProfile((current) => ({
            ...current,
            ...savedProfile,
            name: savedProfile.name || current.name || currentUser.displayName || '',
            email: savedProfile.email || currentUser.email || '',
            instituteId: savedProfile.instituteId || current.instituteId || '',
            instituteName: savedProfile.instituteName || current.instituteName || '',
          }))
        })
        .catch(() => {})
        .finally(() => setProfileLoading(false))
    })
  }, [])

  async function handleSignOut() {
    await signOut(firebaseAuth)
    window.location.replace('/login')
  }

  const current = tabs.find((tab) => tab.id === activeTab) || tabs[0]
  const latestPrograms = useMemo(
    () =>
      allCourses.slice(0, 4).map((course) => ({
        id: course.id,
        title: course.title,
        category: course.domain || course.targetRole,
        image: course.imageUrl || facultyProgramImage,
        description: course.description || '',
      })),
    [allCourses],
  )
  const displayName = profile.name || user?.displayName || user?.email?.split('@')[0] || 'there'
  const enrolledCourses = enrolledCourseIds
    .map((id) => allCourses.find((course) => course.id === id))
    .filter(Boolean)
  const profileSteps = [
    Boolean(profile.image),
    Boolean(profile.name?.trim()),
    Boolean(profile.phone?.trim()),
    Boolean(profile.location?.trim()),
    Boolean(profile.bio?.trim()),
    Boolean(profile.options?.length),
  ]
  const profileCompletion = Math.round(
    (profileSteps.filter(Boolean).length / profileSteps.length) * 100,
  )
  const isFirstLogin = Boolean(user) && !hasShownProfilePrompt(user)
  // Keep other tabs locked until the profile is 100% complete, even after the
  // first-login prompt was shown or if a field is cleared later.
  const profileGateActive = Boolean(user) && profileCompletion < 100 && !profileLoading
  const visibleTab = profileGateActive ? 'profile' : activeTab
  const dashboardCards = [
    { id: 'my-learnings', label: 'My Learning', count: enrolledCourseIds.length, Icon: LearningsIcon },
    { id: 'training-programs', label: 'Training Programs', count: 0, Icon: TrainingIcon },
    { id: 'my-certificate', label: 'My Certificates', count: certificateCount, Icon: CertificateIcon },
    { id: 'profile', label: 'Profile Completion', count: profileCompletion, Icon: ProfileIcon, unit: '%' },
  ]

  useEffect(() => {
    if (isFirstLogin && profileCompletion >= 100 && !profileLoading && user) {
      markProfilePromptShown(user)
    }
  }, [isFirstLogin, profileCompletion, profileLoading, user])

  useEffect(() => {
    if (!profileGateActive) return
    setActiveTab('profile')
    setTabInUrl('profile')
    saveUserActiveTab('profile', user)
  }, [profileGateActive, user])

  function handleTabClick(id) {
    if (profileGateActive && id !== 'profile') {
      setActiveTab('profile')
      setTabInUrl('profile')
      saveUserActiveTab('profile', user)
      setSidebarOpen(false)
      return
    }

    setActiveTab(id)
    setTabInUrl(id)
    saveUserActiveTab(id, user)
    setSidebarOpen(false)
  }

  async function handleOpenCourse(program) {
    if (!program.id) {
      handleTabClick('training-programs')
      return
    }
    if (enrollingCourseId) return

    setEnrollingCourseId(program.id)
    try {
      const result = await registerForCourse(program.id, 'Student', user)
      if (!result.ok) {
        window.alert(result.reason)
        return
      }
      setEnrolledCourseIds(result.enrolledCourseIds)
      setActiveTab('my-learnings')
      setSidebarOpen(false)
    } catch (error) {
      window.alert(error?.message || 'Could not register for this course.')
    } finally {
      setEnrollingCourseId(null)
    }
  }

  function handleContinueCourse(program, completion = 0) {
    if (!program.id) return
    if (completion >= 100) {
      window.location.assign(`/courses/${encodeURIComponent(program.id)}`)
      return
    }
    const welcome = completion === 0 ? '?welcome=1' : ''
    window.location.assign(`/courses/${encodeURIComponent(program.id)}${welcome}`)
  }

  const dashboardLoading = !user || profileLoading || coursesLoading

  return (
    <main className="user-dashboard">
      {sidebarOpen && (
        <button
          className="student-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`student-sidebar${sidebarOpen ? ' student-sidebar--open' : ''}`}>
        <a className="student-sidebar__brand" href="/dashboard" aria-label="ProAzure Academy dashboard">
          <img className="student-sidebar__brand-logo" src={proazureLogo} alt="ProAzure Academy" />
        </a>

        <nav className="student-sidebar__nav" aria-label="Student dashboard navigation">
          <span className="student-sidebar__label">Menu</span>
          {tabs.map(({ id, label, Icon }) => (
            <button
              className={`student-nav-item${activeTab === id ? ' student-nav-item--active' : ''}`}
              key={id}
              type="button"
              disabled={profileGateActive && id !== 'profile'}
              title={profileGateActive && id !== 'profile' ? 'Complete your profile to 100% to access the dashboard.' : undefined}
              onClick={() => handleTabClick(id)}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>

        {profileGateActive && (
          <p className="student-sidebar__note" style={{ margin: '0 1rem 0.75rem', fontSize: '0.82rem', color: '#b91c1c', lineHeight: 1.4 }}>
            Complete your profile to 100% to access the dashboard.
          </p>
        )}
        <div className="student-sidebar__footer">
          <span>{user?.email}</span>
          <button type="button" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
      </aside>

      <section className="student-main">
        <header className="student-topbar">
          <div className="student-topbar__heading">
            <button
              className="student-menu-toggle"
              type="button"
              aria-label="Toggle navigation"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <div>
              <h1>Student Portal</h1>
              <p>Welcome back, {displayName}</p>
            </div>
          </div>
          <div className="student-topbar__actions">
            <NotificationBell />
          </div>
        </header>

        <div className="student-content">
          {dashboardLoading ? (
            <DashboardSkeleton />
          ) : visibleTab === 'profile' ? (
            <UserProfilePage
              user={user}
              profile={profile}
              setProfile={setProfile}
              completion={profileCompletion}
            />
          ) : visibleTab === 'dashboard' ? (
            <>
              <section className="student-page-card student-profile-card" style={{ position: 'relative' }}>
                {profile?.accountExpiryAt && (
                  <span
                    className="student-profile-card__expiry"
                    style={{
                      position: 'absolute',
                      top: '1rem',
                      right: '1rem',
                      margin: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.3rem 0.75rem',
                      borderRadius: '999px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      lineHeight: 1,
                      color: '#92400e',
                      background: '#fef3c7',
                      border: '1px solid #fcd34d',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Expires at: {new Date(profile.accountExpiryAt).toLocaleDateString()}
                  </span>
                )}
                <img
                  className="student-profile-card__image"
                  src={profile.image || defaultProfileImage}
                  alt={`${displayName} profile`}
                  onError={(event) => {
                    event.currentTarget.onerror = null
                    event.currentTarget.src = defaultProfileImage
                  }}
                />
                <div className="student-profile-card__details">
                    <h2>{displayName}</h2>
                    <p className="student-profile-card__role">{role}</p>
                    <p className="student-profile-card__email">{profile.instituteName}</p>
                  </div>

                </section>
              <div className="student-stats-grid institute-stats-grid">
                {dashboardCards.map(({ id, label, count, Icon, unit }) => (
                  <button
                    className="student-stat-card"
                    key={id}
                    type="button"
                    onClick={() => handleTabClick(id)}
                  >
                    <Icon />
                    <strong>{count}{unit || ''}</strong>
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <section className="student-latest-programs">
                <div className="student-section-heading">
                  <h3>Latest Programs</h3>
                </div>
                {coursesError ? (
                  <ErrorState
                    compact
                    title="Programs could not be loaded"
                    message={coursesError}
                    onRetry={handleCoursesRetry}
                  />
                ) : latestPrograms.length ? (
                  <div className="student-latest-programs__grid">
                    {latestPrograms.map((program, index) => (
                      <article className="student-program-card" key={program.id || `${program.title}-${index}`}>
                        <div className="student-program-card__media">
                          <img src={program.image} alt="" loading="lazy" decoding="async" />
                        </div>
                        <div className="student-program-card__body">
                          <span className="student-program-card__eyebrow">Latest Program</span>
                          <h4>{program.title}</h4>
                          {program.description && <p>{program.description}</p>}
                          <p className="student-program-card__category">{program.category}</p>
                          <button
                            className="student-program-card__button"
                            type="button"
                            disabled={enrolledCourseIds.includes(program.id) || enrollingCourseId === program.id}
                            onClick={() => handleOpenCourse(program)}
                          >
                            {enrollingCourseId === program.id ? (
                              <span className="auth-submit__spinner" aria-hidden="true" />
                            ) : enrolledCourseIds.includes(program.id) ? (
                              'Enrolled'
                            ) : (
                              'Enroll Now'
                            )}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    compact
                    icon="courses"
                    title="No programs available yet"
                    message="Programs assigned to your institute and role will appear here."
                  />
                )}
              </section>
            </>
          ) : visibleTab === 'my-learnings' ? (
            <section className="student-page-card student-learnings-page">
              <div className="student-card__header">
                <div>
                  <span className="student-card__kicker">Course Library</span>
                  <h2>My Learnings</h2>
                  <p>Enrolled courses and progress, all in one place.</p>
                </div>
              </div>
              {coursesError ? (
                <ErrorState
                  compact
                  title="Your learnings could not be loaded"
                  message={coursesError}
                  onRetry={handleCoursesRetry}
                />
              ) : enrolledCourses.length ? (
                <div className="student-latest-programs student-learnings">
                  <div className="student-section-heading">
                    <h3>Enrolled Courses</h3>
                  </div>
                  <div className="student-latest-programs__grid">
                    {enrolledCourses.map((course) => {
                      const completion = getCompletionPercentage(
                        course,
                        progressByCourseId[course.id] ?? progressByCourseId[String(course.id)],
                      )

                      return (
                        <article className="student-program-card" key={course.id}>
                          <div className="student-program-card__media">
                            <img
                              src={course.imageUrl || facultyProgramImage}
                              alt=""
                              loading="lazy"
                              decoding="async"
                            />
                          </div>
                          <div className="student-program-card__body">
                            <span className="student-program-card__eyebrow">
                              {course.targetRole || 'Course'}
                            </span>
                            <h4>{course.title}</h4>
                            <p>{course.description}</p>
                            <p className="student-program-card__category">{course.domain}</p>
                            <div className="student-course-progress">
                              <div className="student-course-progress__meta">
                                <span>Course completion</span>
                                <strong>{completion}%</strong>
                              </div>
                              <div className="student-course-progress__track">
                                <div
                                  className="student-course-progress__bar"
                                  style={{ width: `${completion}%` }}
                                />
                              </div>
                            </div>
                            <button
                              className="student-program-card__button"
                              type="button"
                              onClick={() => handleContinueCourse(course, completion)}
                            >
                              {completion >= 100
                                ? 'View Course'
                                : completion === 0
                                  ? 'Start Course'
                                  : 'Continue Learning'}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
                              ) : (
                <EmptyState
                  compact
                  icon="learnings"
                  title="No enrolled courses yet"
                  message="Browse the dashboard programs and enroll in a course to see it here."
                >
                  <button
                    className="student-program-card__button"
                    type="button"
                    onClick={() => handleTabClick('courses')}
                  >
                    Browse Courses
                  </button>
                </EmptyState>
              )}
            </section>
          ) : visibleTab === 'courses' ? (
            <StudentCoursesPage
              courses={allCourses}
              enrolledCourseIds={enrolledCourseIds}
              loading={coursesLoading}
              error={coursesError}
              onEnroll={handleOpenCourse}
              onRetry={handleCoursesRetry}
            />
          ) : visibleTab === 'online-session' ? (
            <OnlineSessionsPage />
          ) : visibleTab === 'my-certificate' ? (
            <MyCertificatesPage onCertificatesChange={handleCertificatesChange} />
          ) : visibleTab === 'help' ? (
            <HelpPage user={user} profile={profile} portalType="Student" />
          ) : visibleTab === 'training-programs' ? (
            <section className="student-page-card my-trainings-page">
              <div className="student-card__header">
                <div>
                  <span className="student-card__kicker">Training Programs</span>
                  <h2>My Trainings</h2>
                  <p>Programs available for your account.</p>
                </div>
              </div>
              <TrainingProgramsEmpty />
            </section>
          ) : (
            <section className="student-page-card">
              <h2>{current.label}</h2>
            </section>
          )}
        </div>
      </section>
    </main>
  )
}







