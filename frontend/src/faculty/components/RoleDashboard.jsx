import { useCallback, useEffect, useMemo, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import defaultProfileImage from '../assets/default-profile.svg'
import proazureLogo from '../assets/Proazure Academy Logo.png'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import UserProfilePage from '../../portal/components/UserProfilePage.jsx'
import MyCertificatesPage from './MyCertificatesPage.jsx'
import HelpPage from '../../components/HelpPage.jsx'
import NotificationBell from '../../components/NotificationBell.jsx'
import OnlineSessionsPage from './OnlineSessionsPage.jsx'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import FacultyEmptyState from './FacultyEmptyState.jsx'
import FacultyErrorState from './FacultyErrorState.jsx'
import { FacultyCourseGridSkeleton, FacultyDashboardSkeleton } from './FacultySkeleton.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { syncAllCertificates, syncCertificates } from '../../portal/lib/certificates.js'
import { writeTabData } from '../../lib/tabDataCache.js'
import {
  approveInstituteFaculty,
  approveInstituteStudent,
  deleteInstituteFaculty,
  deleteInstituteStudent,
  fetchAssignedCourses,
  fetchInstituteFaculty,
  fetchInstituteStudents,
  fetchMyDocuments,
  fetchMyInstituteProfile,
  fetchRegistrationStatus,
  rejectInstituteFaculty,
  registerForCourse,
  rejectInstituteStudent,
  setInstituteFacultyActive,
  setInstituteStudentActive,
  loadProfileFromDb,
  openDocumentFile,
  saveProfileRoleToDb,
  syncLearningState,
} from '../lib/executiveTeam.js'
import {
  clearUserSessionStorage,
  getDashboardPathForRole,
  getUserRole,
  isApprovalRole,
  normalizeRole,
  saveUserRole,
} from '../lib/dashboardRoutes.js'
import {
  getAccountId,
  getScopedStorageKey,
  getTabFromUrl,
  hasShownProfilePrompt,
  loadUserProfile,
  markProfilePromptShown,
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
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M8 9h8M8 13h5" />
      <path d="m15 15 2 2 3-3" />
    </svg>
  )
}

function StudentProgramIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m2 9 10-6 10 6-10 6z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M22 9v6" />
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

function FacultyManagementIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20v-1.5A5.5 5.5 0 0 1 8.5 13h1A5.5 5.5 0 0 1 15 18.5V20" />
      <path d="M17 11v6M14 14h6" />
    </svg>
  )
}

function ReportsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h9l4 4v14H6z" />
      <path d="M15 3v5h4M9 12h6M9 16h6" />
    </svg>
  )
}

function DocumentsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7 3h7l4 4v14H7z" />
      <path d="M14 3v5h4M10 12h5M10 16h5" />
      <path d="M4 7v14h13" />
    </svg>
  )
}

function EventsActivitiesIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M7 3v4M17 3v4M3 10h18" />
      <path d="m12 13 1.5 3 3.5 0.5-2.5 2.5 0.6 3.5L12 20.8 8.9 22.5l0.6-3.5L7 16.5l3.5-0.5z" />
    </svg>
  )
}

const institutionTabs = [
  { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { id: 'student-management', label: 'Student Management', Icon: StudentProgramIcon },
  { id: 'faculty', label: 'Faculty Management', Icon: FacultyManagementIcon },
  { id: 'programs-and-trainings', label: 'Programs and Trainings', Icon: TrainingIcon },
  { id: 'events-and-activities', label: 'Events and Activities', Icon: EventsActivitiesIcon },
  { id: 'reports', label: 'Reports & Attendance', Icon: ReportsIcon },
  { id: 'documents', label: 'Documents', Icon: DocumentsIcon },
  { id: 'profile', label: 'Profile', Icon: ProfileIcon },
  { id: 'help', label: 'Help', Icon: HelpIcon },
]

const institutionTabDescriptions = {
  dashboard: 'An overview of your institution activities, programs, and updates.',
  'student-management': 'Manage student records, enrollments, batches, and progress.',
  faculty: 'Manage faculty profiles, participation, and program assignments.',
  'programs-and-trainings': 'Plan and manage training programs, workshops, and sessions.',
  'events-and-activities': 'Organize and review institutional events, drives, and activities.',
  reports: 'Review activity summaries, completion data, and institutional reports.',
  documents: 'Access MoUs, plans, certificates, and other supporting documents.',
}

const DASHBOARD_TAB_KEY = 'proazure-dashboard-tab'

function formatStudentDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString()
}

export default function RoleDashboard({ role, portalId, portalLabel, learningLabel }) {
  const tabBaseKey = `${DASHBOARD_TAB_KEY}-${portalId}`
  const tabStorageKey = getScopedStorageKey(tabBaseKey)
  const isInstitutionDashboard = portalId === 'institutions-educators'
  const tabs = isInstitutionDashboard
    ? institutionTabs
    : [
        { id: 'dashboard', label: 'Dashboard', Icon: DashboardIcon },
        { id: 'courses', label: 'Courses', Icon: StudentProgramIcon },
        { id: 'my-learnings', label: learningLabel, Icon: LearningsIcon },
        { id: 'online-session', label: 'Online Session', Icon: EventsActivitiesIcon },
        { id: 'training-programs', label: "Faculty Programs (FDP'S)", Icon: TrainingIcon },
        { id: 'my-certificate', label: 'My Certificate', Icon: CertificateIcon },
        { id: 'profile', label: 'Profile', Icon: ProfileIcon },
        { id: 'help', label: 'Help', Icon: HelpIcon },
      ]

  const [user, setUser] = useState(firebaseAuth.currentUser)
  const [activeTab, setActiveTab] = useState(() => {
    const urlTab = getTabFromUrl(tabs.map((tab) => tab.id))
    return urlTab || 'dashboard'
  })
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [userCourses, setUserCourses] = useState([])
  const [userCoursesLoading, setUserCoursesLoading] = useState(!isInstitutionDashboard)
  const [userCoursesError, setUserCoursesError] = useState('')
  const [userCoursesReason, setUserCoursesReason] = useState('')
  const [learningStateError, setLearningStateError] = useState('')
  const [learningStateLoading, setLearningStateLoading] = useState(!isInstitutionDashboard)
  const [coursesReloadKey, setCoursesReloadKey] = useState(0)
  const [learningVisibleLimit, setLearningVisibleLimit] = useState(9)
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([])
  const [enrollingCourseId, setEnrollingCourseId] = useState(null)
  const [progressByCourseId, setProgressByCourseId] = useState({})
  const [profile, setProfile] = useState(() => loadUserProfile(firebaseAuth.currentUser))
  const [profileLoading, setProfileLoading] = useState(true)
  const [certificateCount, setCertificateCount] = useState(0)
  const [certificateCountError, setCertificateCountError] = useState('')
  const [instituteStudents, setInstituteStudents] = useState([])
  const [instituteStudentsLoading, setInstituteStudentsLoading] = useState(isInstitutionDashboard)
  const [instituteStudentsError, setInstituteStudentsError] = useState('')
  const [studentActionId, setStudentActionId] = useState('')
  const [studentActionMessage, setStudentActionMessage] = useState('')
  const [instituteFaculty, setInstituteFaculty] = useState([])
  const [instituteFacultyLoading, setInstituteFacultyLoading] = useState(isInstitutionDashboard)
  const [instituteFacultyError, setInstituteFacultyError] = useState('')
  const [facultyActionId, setFacultyActionId] = useState('')
  const [facultyActionMessage, setFacultyActionMessage] = useState('')
  const [instituteProfile, setInstituteProfile] = useState(null)
  const [instituteProfileLoading, setInstituteProfileLoading] = useState(isInstitutionDashboard)
  const [instituteProfileError, setInstituteProfileError] = useState('')
  const [instituteDocuments, setInstituteDocuments] = useState([])
  const [instituteDocumentsLoading, setInstituteDocumentsLoading] = useState(false)
  const [instituteDocumentsError, setInstituteDocumentsError] = useState('')
  const handleCertificatesChange = useCallback((count) => setCertificateCount(count), [])

  function refreshServerState(currentUser) {
    if (!currentUser) {
      setEnrolledCourseIds([])
      setProgressByCourseId({})
      setCertificateCount(0)
      setLearningStateLoading(false)
      return
    }

    if (isInstitutionDashboard) {
      syncLearningState(currentUser)
        .then((learning) => {
          const ids = Array.isArray(learning?.enrolledCourseIds)
            ? learning.enrolledCourseIds.map(String)
            : []
          setEnrolledCourseIds(ids)
          setProgressByCourseId(learning?.progressByCourseId || {})
          return syncCertificates(ids, currentUser)
        })
        .then((certificates) => {
          setCertificateCount(normalizeCertificates(certificates).length)
        })
        .catch(() => {})
      return
    }

    setLearningStateError('')
    setCertificateCountError('')
    setLearningStateLoading(true)
    syncLearningState(currentUser)
      .then((learning) => {
        const ids = Array.isArray(learning?.enrolledCourseIds)
          ? learning.enrolledCourseIds.map(String)
          : []
        setEnrolledCourseIds(ids)
        setProgressByCourseId(learning?.progressByCourseId || {})
      })
      .catch((error) => {
        setLearningStateError(error?.message || 'Could not load your enrolled courses.')
      })
      .finally(() => {
        setLearningStateLoading(false)
      })

    syncAllCertificates(currentUser)
      .then((certificates) => {
        const certificateList = normalizeCertificates(certificates)
        setCertificateCount(certificateList.length)
        writeTabData('faculty-certificates', { certificates: certificateList }, currentUser)
      })
      .catch((error) => {
        setCertificateCountError(error?.message || 'Could not load your certificates.')
      })
  }

  const current = tabs.find((tab) => tab.id === activeTab) || tabs[0]
  const displayName = profile.name || user?.displayName || user?.email?.split('@')[0] || 'there'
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
  const profileComplete = isInstitutionDashboard
    ? [
        Boolean(instituteProfile?.logoUrl),
        Boolean(instituteProfile?.instituteName),
        Boolean(instituteProfile?.instituteType),
        Boolean(instituteProfile?.instituteCode),
        Boolean(instituteProfile?.establishedYear),
        Boolean(instituteProfile?.affiliatedUniversityBoard),
        Boolean(instituteProfile?.location),
        Boolean(instituteProfile?.departments),
        Boolean(instituteProfile?.coursesOffered),
      ].every(Boolean)
    : profileCompletion >= 100
  const isFirstLogin = Boolean(user) && !hasShownProfilePrompt(user)
  const profileGateActive = isFirstLogin && !profileComplete && !profileLoading
  const assignedCourses = userCourses.filter(
    (course) => course.programType !== 'faculty-program',
  )
  const assignedFacultyPrograms = userCourses.filter(
    (course) => course.programType === 'faculty-program',
  )
  const enrolledCourses = enrolledCourseIds
    .map((id) => userCourses.find((course) => course.id === id))
    .filter(Boolean)
  const latestPrograms = useMemo(
    () =>
      userCourses.slice(0, 4).map((course) => ({
        id: course.id,
        title: course.title,
        category: course.domain || course.targetRole,
        image: course.imageUrl || facultyProgramImage,
        description: course.description || '',
        isFacultyProgram: course.programType === 'faculty-program',
      })),
    [userCourses],
  )
  const displayedEnrolledCourses = enrolledCourses.slice(0, learningVisibleLimit)

  useEffect(() => {
    if (!isInstitutionDashboard) setLearningVisibleLimit(9)
  }, [enrolledCourseIds, isInstitutionDashboard])

  const dashboardCards = [
    { id: 'my-learnings', label: learningLabel, count: enrolledCourseIds.length, Icon: LearningsIcon },
    { id: 'training-programs', label: "Faculty Programs (FDP'S)", count: 0, Icon: TrainingIcon },
    {
      id: 'my-certificate',
      label: 'My Certificates',
      count: certificateCountError ? '—' : certificateCount,
      Icon: CertificateIcon,
    },
    { id: 'profile', label: 'Profile Completion', count: profileCompletion, Icon: ProfileIcon, unit: '%' },
  ]
  const pendingStudentCount = instituteStudents.filter(
    (student) => student.status === 'pending',
  ).length
  const instituteDashboardCards = [
    { id: 'student-management', label: 'Total Students', count: instituteStudents.length, Icon: StudentProgramIcon },
    { id: 'faculty', label: 'Total Faculty', count: instituteFaculty.length, Icon: FacultyManagementIcon },
    { id: 'programs-and-trainings', label: 'Total Programs', count: 0, Icon: TrainingIcon },
    { id: 'events-and-activities', label: 'Total Events', count: 0, Icon: EventsActivitiesIcon },
  ]
  useEffect(() => {
    const normalizedRole = normalizeRole(role)
    if (
      !user ||
      isInstitutionDashboard ||
      !['Student', 'Faculty'].includes(normalizedRole)
    ) {
      setUserCourses([])
      setUserCoursesLoading(false)
      return undefined
    }

    let active = true
    setUserCoursesLoading(true)
    setUserCoursesError('')
    setUserCoursesReason('')

    async function loadUserCourses() {
      try {
        const data = await fetchAssignedCourses(normalizedRole, user)
        if (!active) return
        setUserCourses(data.courses || [])
        setUserCoursesReason(data.reason || '')
      } catch (error) {
        if (!active) return
        setUserCourses([])
        setUserCoursesError(error?.message || 'Could not load assigned courses.')
      } finally {
        if (active) setUserCoursesLoading(false)
      }
    }

    loadUserCourses()
    return () => {
      active = false
    }
  }, [isInstitutionDashboard, role, user, coursesReloadKey])

  useEffect(() => {
    saveUserProfile(profile, user)
  }, [profile, user])

  useEffect(() => {
    if (!user) return

    setProfile((currentProfile) => ({
      ...currentProfile,
      name: currentProfile.name || user.displayName || '',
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
      refreshServerState(currentUser)
      saveProfileRoleToDb(getAccountId(currentUser), getUserRole(currentUser)).catch(() => {})

      loadProfileFromDb(getAccountId(currentUser))
        .then((savedProfile) => {
          if (!savedProfile) return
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

  useEffect(() => {
    if (!user) return undefined

    let active = true

    async function run() {
      let storedRole = getUserRole(user)

      if (storedRole === 'Student' || !isApprovalRole(storedRole)) {
        try {
          const result = await fetchRegistrationStatus({ role: '' })
          const resolvedRole = normalizeRole(result?.approval?.role)
          if (resolvedRole) {
            storedRole = resolvedRole
            saveUserRole(user.email || '', resolvedRole, user.uid || '')
          }
        } catch {
          // Fall back to the locally stored role.
        }
      }

      if (!active) return
      if (storedRole !== role || !isApprovalRole(storedRole)) {
        window.location.replace(getDashboardPathForRole(storedRole))
        return
      }

      async function verifyApproval() {
        try {
          const approval = await fetchRegistrationStatus({
            email: user.email || '',
            role: storedRole,
            name: user.displayName || '',
            firebaseUid: user.uid,
          })
          if (!approval?.approval) {
            if (active) window.location.replace('/pending-approval')
            return
          }
          if (active && approval.approval.instituteId) {
            setProfile((current) => ({
              ...current,
              instituteId: approval.approval.instituteId || current.instituteId || '',
              instituteName: approval.approval.instituteName || current.instituteName || '',
            }))
          }
          if (active && approval.status !== 'approved') {
            window.location.replace('/pending-approval')
          }
        } catch {
          if (active) window.location.replace('/pending-approval')
        }
      }

      verifyApproval()
    }

    run()

    return () => {
      active = false
    }
  }, [user, role])

  useEffect(() => {
    if (
      !user ||
      !isInstitutionDashboard ||
      (activeTab !== 'dashboard' &&
        activeTab !== 'student-management' &&
        activeTab !== 'faculty')
    ) {
      return undefined
    }

    let active = true
    setInstituteStudentsLoading(true)
    setInstituteStudentsError('')
    setInstituteFacultyLoading(true)
    setInstituteFacultyError('')

    fetchInstituteStudents(user)
      .then((students) => {
        if (active) setInstituteStudents(students)
      })
      .catch((error) => {
        if (active) {
          setInstituteStudents([])
          setInstituteStudentsError(error?.message || 'Could not load students.')
        }
      })
      .finally(() => {
        if (active) setInstituteStudentsLoading(false)
      })

    fetchInstituteFaculty(user)
      .then((faculty) => {
        if (active) setInstituteFaculty(faculty)
      })
      .catch((error) => {
        if (active) {
          setInstituteFaculty([])
          setInstituteFacultyError(error?.message || 'Could not load faculty.')
        }
      })
      .finally(() => {
        if (active) setInstituteFacultyLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isInstitutionDashboard, activeTab])

  useEffect(() => {
    if (
      !user ||
      !isInstitutionDashboard ||
      (activeTab !== 'profile' && activeTab !== 'dashboard')
    ) {
      return undefined
    }

    let active = true
    setInstituteProfileLoading(true)
    setInstituteProfileError('')

    fetchMyInstituteProfile(user)
      .then((profile) => {
        if (active) setInstituteProfile(profile)
      })
      .catch((error) => {
        if (active) {
          setInstituteProfile(null)
          setInstituteProfileError(error?.message || 'Could not load your institute profile.')
        }
      })
      .finally(() => {
        if (active) setInstituteProfileLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isInstitutionDashboard, activeTab])

  useEffect(() => {
    if (!user || !isInstitutionDashboard || activeTab !== 'documents') {
      return undefined
    }

    let active = true
    setInstituteDocumentsLoading(true)
    setInstituteDocumentsError('')

    fetchMyDocuments(user)
      .then((data) => {
        if (active) setInstituteDocuments(data)
      })
      .catch((error) => {
        if (active) {
          setInstituteDocuments([])
          setInstituteDocumentsError(error?.message || 'Could not load documents.')
        }
      })
      .finally(() => {
        if (active) setInstituteDocumentsLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isInstitutionDashboard, activeTab])

  async function handleStudentDecision(id, status) {
    if (!user) return
    setStudentActionId(id)
    setStudentActionMessage('')

    try {
      const result =
        status === 'approved'
          ? await approveInstituteStudent(id, user)
          : await rejectInstituteStudent(id, user)
      const updated = result?.student
      setInstituteStudents((current) =>
        current.map((student) => (student.id === id ? { ...student, ...updated } : student)),
      )
      setStudentActionMessage(`${updated?.name || 'Student'} has been ${status}.`)
    } catch (error) {
      setStudentActionMessage(error?.message || 'Could not update this student.')
    } finally {
      setStudentActionId('')
    }
  }

  async function handleFacultyDecision(id, status) {
    if (!user) return
    setFacultyActionId(id)
    setFacultyActionMessage('')

    try {
      const result =
        status === 'approved'
          ? await approveInstituteFaculty(id, user)
          : await rejectInstituteFaculty(id, user)
      const updated = result?.faculty
      setInstituteFaculty((current) =>
        current.map((faculty) => (faculty.id === id ? { ...faculty, ...updated } : faculty)),
      )
      setFacultyActionMessage(`${updated?.name || 'Faculty'} has been ${status}.`)
    } catch (error) {
      setFacultyActionMessage(error?.message || 'Could not update this faculty.')
    } finally {
      setFacultyActionId('')
    }
  }

  async function handleStudentActiveToggle(id, active) {
    if (!user) return
    setStudentActionId(id)
    setStudentActionMessage('')

    try {
      const result = await setInstituteStudentActive(id, active, user)
      const updated = result?.student
      setInstituteStudents((current) =>
        current.map((student) => (student.id === id ? { ...student, ...updated } : student)),
      )
      setStudentActionMessage(`${updated?.name || 'Student'} has been ${active ? 'activated' : 'deactivated'}.`)
    } catch (error) {
      setStudentActionMessage(error?.message || 'Could not update this student account.')
    } finally {
      setStudentActionId('')
    }
  }

  async function handleStudentDelete(id, name) {
    if (!user) return
    if (!window.confirm(`Delete ${name || 'this student'} account? This cannot be undone.`)) return

    setStudentActionId(id)
    setStudentActionMessage('')

    try {
      await deleteInstituteStudent(id, user)
      setInstituteStudents((current) => current.filter((student) => student.id !== id))
      setStudentActionMessage(`${name || 'Student'} account has been deleted.`)
    } catch (error) {
      setStudentActionMessage(error?.message || 'Could not delete this student account.')
    } finally {
      setStudentActionId('')
    }
  }

  async function handleFacultyActiveToggle(id, active) {
    if (!user) return
    setFacultyActionId(id)
    setFacultyActionMessage('')

    try {
      const result = await setInstituteFacultyActive(id, active, user)
      const updated = result?.faculty
      setInstituteFaculty((current) =>
        current.map((faculty) => (faculty.id === id ? { ...faculty, ...updated } : faculty)),
      )
      setFacultyActionMessage(`${updated?.name || 'Faculty'} has been ${active ? 'activated' : 'deactivated'}.`)
    } catch (error) {
      setFacultyActionMessage(error?.message || 'Could not update this faculty account.')
    } finally {
      setFacultyActionId('')
    }
  }

  async function handleFacultyDelete(id, name) {
    if (!user) return
    if (!window.confirm(`Delete ${name || 'this faculty'} account? This cannot be undone.`)) return

    setFacultyActionId(id)
    setFacultyActionMessage('')

    try {
      await deleteInstituteFaculty(id, user)
      setInstituteFaculty((current) => current.filter((faculty) => faculty.id !== id))
      setFacultyActionMessage(`${name || 'Faculty'} account has been deleted.`)
    } catch (error) {
      setFacultyActionMessage(error?.message || 'Could not delete this faculty account.')
    } finally {
      setFacultyActionId('')
    }
  }

  async function handleDocumentAction(event, record, view) {
    event.preventDefault()
    try {
      await openDocumentFile(record, { view, user })
    } catch (actionError) {
      window.alert(actionError?.message || 'Document could not be opened.')
    }
  }

  useEffect(() => {
    if (isFirstLogin && profileComplete && !profileLoading && user) {
      markProfilePromptShown(user)
    }
  }, [isFirstLogin, profileComplete, profileLoading, user])

  useEffect(() => {
    if (!profileGateActive) return
    setActiveTab('profile')
    setTabInUrl('profile')
    window.localStorage.setItem(tabStorageKey, 'profile')
  }, [profileGateActive, user, tabStorageKey])

  async function handleSignOut() {
    try {
      await signOut(firebaseAuth)
    } catch {
      // Still clear local session state even if remote sign-out fails.
    }
    clearUserSessionStorage()
    window.location.replace('/login')
  }

  function handleTabClick(id) {
    if (id === 'logout') {
      handleSignOut()
      return
    }

    if (profileGateActive && id !== 'profile') {
      setActiveTab('profile')
      setTabInUrl('profile')
      window.localStorage.setItem(tabStorageKey, 'profile')
      setSidebarOpen(false)
      return
    }

    if (id !== activeTab) {
      if (isInstitutionDashboard && ['dashboard', 'student-management', 'faculty'].includes(id)) {
        setInstituteStudentsLoading(true)
        setInstituteFacultyLoading(true)
      }
      if (isInstitutionDashboard && ['profile', 'dashboard'].includes(id)) {
        setInstituteProfileLoading(true)
      }
      if (isInstitutionDashboard && id === 'documents') {
        setInstituteDocumentsLoading(true)
      }
    }

    setActiveTab(id)
    setTabInUrl(id)
    window.localStorage.setItem(tabStorageKey, id)
    setSidebarOpen(false)
  }

  async function handleOpenCourse(program) {
    if (!program.id) return
    if (enrollingCourseId) return

    setEnrollingCourseId(program.id)
    try {
      const result = await registerForCourse(program.id, role, user)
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

  const dashboardLoading =
    !user ||
    (isInstitutionDashboard
      ? (['dashboard', 'student-management', 'faculty'].includes(activeTab) &&
          (instituteStudentsLoading || instituteFacultyLoading)) ||
        (['profile', 'dashboard'].includes(activeTab) && instituteProfileLoading) ||
        (activeTab === 'documents' && instituteDocumentsLoading)
      : (['dashboard', 'courses', 'my-learnings', 'training-programs'].includes(activeTab) &&
          userCoursesLoading) ||
        (activeTab === 'my-learnings' && learningStateLoading))

  function handleFacultyRetry() {
    setCoursesReloadKey((key) => key + 1)
    if (user) refreshServerState(user)
  }

  return (
    <main className="user-dashboard faculty-dashboard">
      {sidebarOpen && (
        <button
          className="student-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`student-sidebar${sidebarOpen ? ' student-sidebar--open' : ''}`}>
        <a className="student-sidebar__brand" href="/dashboard/faculty" aria-label="ProAzure Academy dashboard">
          <img className="student-sidebar__brand-logo" src={proazureLogo} alt="ProAzure Academy" />
        </a>

        <nav className="student-sidebar__nav" aria-label={`${portalLabel} navigation`}>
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
              {Icon ? <Icon /> : null}
              {label}
            </button>
          ))}
        </nav>

        {profileGateActive && (
          <p style={{ margin: '0 1rem 0.75rem', fontSize: '0.82rem', color: '#b91c1c', lineHeight: 1.4 }}>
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
              <h1>{portalLabel}</h1>
              <p>Welcome back, {displayName}</p>
            </div>
          </div>
          <div className="student-topbar__actions">
            <NotificationBell />
          </div>
        </header>

        <div className={`student-content${isInstitutionDashboard && (activeTab === 'student-management' || activeTab === 'faculty') ? ' student-content--wide' : ''}`}>
          {dashboardLoading && (
            isInstitutionDashboard ? (
              <DashboardPageLoader />
            ) : ['courses', 'my-learnings', 'training-programs'].includes(activeTab) ? (
              <FacultyCourseGridSkeleton count={4} label="Loading your courses..." />
            ) : (
              <FacultyDashboardSkeleton />
            )
          )}
          {!dashboardLoading && (isInstitutionDashboard ? (
            activeTab === 'profile' ? (
              <section className="student-page-card institute-profile-view">
                <div className="institute-profile-view__header">
                  <img
                    className="institute-profile-view__logo"
                    src={instituteProfile?.logoUrl || defaultProfileImage}
                    alt="Institute logo"
                  />
                  <div>
                    <h2>{instituteProfile?.instituteName || 'Institute Profile'}</h2>
                    {instituteProfile?.instituteType && (
                      <p className="student-profile-card__role">{instituteProfile.instituteType}</p>
                    )}
                    <p className="student-profile-card__email">{user?.email}</p>
                  </div>
                </div>
                {instituteProfileLoading ? (
                  <div className="faculty-dashboard-skeleton" role="status" aria-busy="true">
                    <span className="faculty-skeleton__label">Loading institute profile...</span>
                    <div className="faculty-dashboard-skeleton__profile">
                      <span className="faculty-skeleton faculty-skeleton__avatar" aria-hidden="true" />
                      <div className="faculty-dashboard-skeleton__copy">
                        <span className="faculty-skeleton faculty-skeleton__line faculty-skeleton__line--title" aria-hidden="true" />
                        <span className="faculty-skeleton faculty-skeleton__line faculty-skeleton__line--short" aria-hidden="true" />
                        <span className="faculty-skeleton faculty-skeleton__line faculty-skeleton__line--medium" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                ) : instituteProfileError ? (
                  <p className="contact-form__error" role="alert">
                    {instituteProfileError}
                  </p>
                ) : !instituteProfile ? (
                  <p className="institute-students__empty">
                    No profile has been created for your institute yet. Please contact the administrator.
                  </p>
                ) : (
                  <dl className="institute-profile-view__details">
                    {instituteProfile.instituteId && (
                      <div>
                        <dt>Institute ID</dt>
                        <dd>{instituteProfile.instituteId}</dd>
                      </div>
                    )}
                    {instituteProfile.instituteCode && (
                      <div>
                        <dt>Institute Code</dt>
                        <dd>{instituteProfile.instituteCode}</dd>
                      </div>
                    )}
                    {instituteProfile.establishedYear && (
                      <div>
                        <dt>Established Year</dt>
                        <dd>{instituteProfile.establishedYear}</dd>
                      </div>
                    )}
                    {instituteProfile.affiliatedUniversityBoard && (
                      <div>
                        <dt>Affiliated University / Board</dt>
                        <dd>{instituteProfile.affiliatedUniversityBoard}</dd>
                      </div>
                    )}
                    {instituteProfile.location && (
                      <div>
                        <dt>Location</dt>
                        <dd>{instituteProfile.location}</dd>
                      </div>
                    )}
                    {instituteProfile.departments && (
                      <div>
                        <dt>Departments</dt>
                        <dd>{instituteProfile.departments}</dd>
                      </div>
                    )}
                    {instituteProfile.coursesOffered && (
                      <div>
                        <dt>Courses Offered</dt>
                        <dd>{instituteProfile.coursesOffered}</dd>
                      </div>
                    )}
                  </dl>
                )}
                <div className="institute-profile-help">
                  <span className="institute-profile-help__icon" aria-hidden="true">i</span>
                  <div>
                    <h3>Profile correction</h3>
                    <p>
                      If any institute details are incorrect, contact{' '}
                      <a href="mailto:proazureacademy@gmail.com">proazureacademy@gmail.com</a> with
                      your institute name and the updated information. Our team will review and
                      correct your profile.
                    </p>
                  </div>
                </div>
              </section>
            ) : activeTab === 'student-management' ? (
              <section className="student-page-card institute-students">
                <div className="institute-students__header">
                  <div>
                    <h2>Student Management</h2>
                    <p className="student-page-card__description">
                      Review student registrations linked to your institute.
                    </p>
                  </div>
                  <span className="institute-students__count">
                    {instituteStudentsError
                      ? '—'
                      : `${instituteStudents.length} ${instituteStudents.length === 1 ? 'student' : 'students'}`}
                  </span>
                </div>
                {instituteStudentsError && (
                  <p className="contact-form__error" role="alert">
                    {instituteStudentsError}
                  </p>
                )}
                {studentActionMessage && (
                  <p className="institute-students__message">{studentActionMessage}</p>
                )}
                {instituteStudentsLoading ? (
                  <LoadingSpinner label="Loading students..." compact />
                ) : instituteStudentsError ? null : instituteStudents.length === 0 ? (
                  <p className="institute-students__empty">
                    No students registered under your institute yet.
                  </p>
                ) : (
                  <div className="admin-data-table institute-students__table institute-students__table--students">
                    <table>
                      <thead>
                        <tr>
                          <th>Student</th>
                          <th>Email</th>
                          <th>Institute</th>
                          <th>Registered</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {instituteStudents.map((student) => (
                          <tr key={student.id}>
                            <td>{student.name || '—'}</td>
                            <td className="admin-users-table__email" title={student.email}>{student.email}</td>
                            <td>
                              {student.instituteName || '—'}
                              {student.instituteId && (
                                <span className="admin-users-table__email">ID {student.instituteId}</span>
                              )}
                            </td>
                            <td>{formatStudentDate(student.createdAt)}</td>
                            <td>
                              <span
                                className={`admin-user-status ${
                                  student.active === false
                                    ? 'admin-user-status--rejected'
                                    : student.status === 'rejected'
                                      ? 'admin-user-status--rejected'
                                      : student.status === 'pending'
                                        ? 'admin-user-status--pending'
                                        : ''
                                }`}
                              >
                                {student.active === false ? 'deactivated' : student.status || 'pending'}
                              </span>
                            </td>
                            <td>
                              {String(student.status || '').trim().toLowerCase() === 'approved' ? (
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit"
                                    type="button"
                                    disabled={studentActionId === student.id}
                                    onClick={() =>
                                      handleStudentActiveToggle(student.id, student.active === false)
                                    }
                                  >
                                    {studentActionId === student.id
                                      ? 'Updating...'
                                      : student.active === false
                                        ? 'Activate'
                                        : 'Deactivate'}
                                  </button>
                                  <button
                                    className="admin-delete"
                                    type="button"
                                    disabled={studentActionId === student.id}
                                    onClick={() => handleStudentDelete(student.id, student.name)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              ) : (
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit institute-student-approve"
                                    type="button"
                                    disabled={studentActionId === student.id}
                                    onClick={() => handleStudentDecision(student.id, 'approved')}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    className="admin-delete institute-student-reject"
                                    type="button"
                                    disabled={
                                      studentActionId === student.id || student.status === 'rejected'
                                    }
                                    onClick={() => handleStudentDecision(student.id, 'rejected')}
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeTab === 'faculty' ? (
              <section className="student-page-card institute-students">
                <div className="institute-students__header">
                  <div>
                    <h2>Faculty Management</h2>
                    <p className="student-page-card__description">
                      Review faculty registrations linked to your institute.
                    </p>
                  </div>
                  <span className="institute-students__count">
                    {instituteFacultyError
                      ? '—'
                      : `${instituteFaculty.length} ${instituteFaculty.length === 1 ? 'faculty member' : 'faculty'}`}
                  </span>
                </div>
                {instituteFacultyError && (
                  <p className="contact-form__error" role="alert">
                    {instituteFacultyError}
                  </p>
                )}
                {facultyActionMessage && (
                  <p className="institute-students__message">{facultyActionMessage}</p>
                )}
                {instituteFacultyLoading ? (
                  <LoadingSpinner label="Loading faculty..." compact />
                ) : instituteFacultyError ? null : instituteFaculty.length === 0 ? (
                  <p className="institute-students__empty">
                    No faculty registered under your institute yet.
                  </p>
                ) : (
                  <div className="admin-data-table institute-students__table institute-students__table--students">
                    <table>
                      <thead>
                        <tr>
                          <th>Faculty</th>
                          <th>Email</th>
                          <th>Institute</th>
                          <th>Registered</th>
                          <th>Status</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {instituteFaculty.map((faculty) => (
                          <tr key={faculty.id}>
                            <td>{faculty.name || '—'}</td>
                            <td className="admin-users-table__email" title={faculty.email}>{faculty.email}</td>
                            <td>
                              {faculty.instituteName || '—'}
                              {faculty.instituteId && (
                                <span className="admin-users-table__email">ID {faculty.instituteId}</span>
                              )}
                            </td>
                            <td>{formatStudentDate(faculty.createdAt)}</td>
                            <td>
                              <span
                                className={`admin-user-status ${
                                  faculty.active === false
                                    ? 'admin-user-status--rejected'
                                    : faculty.status === 'rejected'
                                      ? 'admin-user-status--rejected'
                                      : faculty.status === 'pending'
                                        ? 'admin-user-status--pending'
                                        : ''
                                }`}
                              >
                                {faculty.active === false ? 'deactivated' : faculty.status || 'pending'}
                              </span>
                            </td>
                            <td>
                              {String(faculty.status || '').trim().toLowerCase() === 'approved' ? (
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit"
                                    type="button"
                                    disabled={facultyActionId === faculty.id}
                                    onClick={() =>
                                      handleFacultyActiveToggle(faculty.id, faculty.active === false)
                                    }
                                  >
                                    {facultyActionId === faculty.id
                                      ? 'Updating...'
                                      : faculty.active === false
                                        ? 'Activate'
                                        : 'Deactivate'}
                                  </button>
                                  <button
                                    className="admin-delete"
                                    type="button"
                                    disabled={facultyActionId === faculty.id}
                                    onClick={() => handleFacultyDelete(faculty.id, faculty.name)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              ) : (
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit institute-student-approve"
                                    type="button"
                                    disabled={facultyActionId === faculty.id}
                                    onClick={() => handleFacultyDecision(faculty.id, 'approved')}
                                  >
                                    Approve
                                  </button>
                                  <button
                                    className="admin-delete institute-student-reject"
                                    type="button"
                                    disabled={
                                      facultyActionId === faculty.id || faculty.status === 'rejected'
                                    }
                                    onClick={() => handleFacultyDecision(faculty.id, 'rejected')}
                                  >
                                    Reject
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : activeTab === 'dashboard' ? (
              <>
                <section className="student-page-card student-profile-card">
                  <img
                    className="student-profile-card__image"
                    src={instituteProfile?.logoUrl || profile.image || defaultProfileImage}
                    alt="Profile"
                  />
                  <div className="student-profile-card__details">
                    <h2>{instituteProfile?.instituteName || displayName}</h2>
                    <p className="student-profile-card__role">
                      {instituteProfile?.instituteType || role}
                    </p>
                    <p className="student-profile-card__email">
                      {instituteProfile?.accountEmail || profile.email || user?.email}
                    </p>
                  </div>
                </section>
                <div className="student-stats-grid institute-stats-grid">
                  {instituteDashboardCards.map(({ id, label, count, Icon }) => (
                    <button
                      className="student-stat-card"
                      key={id}
                      type="button"
                      onClick={() => handleTabClick(id)}
                    >
                      <Icon />
                      <strong>{count}</strong>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <section className="student-page-card institute-announcement">
                  <span className="institute-announcement__icon" aria-hidden="true">!</span>
                  <div className="institute-announcement__content">
                    <span className="institute-announcement__label">Announcement</span>
                    <h3>
                      {pendingStudentCount
                        ? `${pendingStudentCount} student registration${pendingStudentCount === 1 ? '' : 's'} awaiting approval`
                        : 'No pending student approvals'}
                    </h3>
                    <p>
                      {pendingStudentCount
                        ? 'Review and approve the latest registrations linked to your institute.'
                        : 'New student registrations linked to your institute will appear here.'}
                    </p>
                  </div>
                  <button
                    className="institute-announcement__action"
                    type="button"
                    onClick={() => handleTabClick('student-management')}
                  >
                    Review students
                  </button>
                </section>
              </>
            ) : activeTab === 'documents' ? (
              <section className="student-page-card documents-page">
                <div className="documents-page__header">
                  <h2>Documents</h2>
                  <p className="student-page-card__description">
                    Access MoUs, plans, certificates, and other supporting documents.
                  </p>
                </div>
                {instituteDocumentsError && (
                  <p className="admin-message admin-message--error">{instituteDocumentsError}</p>
                )}
                {instituteDocumentsLoading ? (
                  <LoadingSpinner label="Loading documents..." />
                ) : instituteDocuments.length ? (
                  <div className="documents-table">
                    <table>
                      <colgroup>
                        <col className="documents-table__col-sr" />
                        <col className="documents-table__col-title" />
                        <col className="documents-table__col-action" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th scope="col">Sr No</th>
                          <th scope="col">Title / Doc Name</th>
                          <th scope="col">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {instituteDocuments.map((document, index) => (
                          <tr key={document.id || index}>
                            <td>{index + 1}</td>
                            <td>{document.title}</td>
                            <td>
                              <div className="documents-table__actions">
                                <a
                                  className="documents-table__button"
                                  href={document.fileUrl || '#'}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={(event) => handleDocumentAction(event, document, true)}
                                >
                                  View
                                </a>
                                <a
                                  className="documents-table__button documents-table__button--download"
                                  href={document.fileUrl || '#'}
                                  download={document.fileName || document.title}
                                  onClick={(event) => handleDocumentAction(event, document, false)}
                                >
                                  Download
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="documents-empty">
                    <span className="documents-empty__icon" aria-hidden="true">▤</span>
                    <h3>No documents yet</h3>
                    <p>
                      MoUs, plans, certificates, and other supporting documents will appear here
                      once they are added.
                    </p>
                  </div>
                )}
              </section>
            ) : activeTab === 'reports' ? (
              <section className="student-page-card reports-page">
                <div className="reports-page__header">
                  <h2>Reports</h2>
                  <p className="student-page-card__description">
                    Review and download reports generated for your institution.
                  </p>
                </div>
                <div className="reports-table">
                  <table>
                    <colgroup>
                      <col className="reports-table__col-sr" />
                      <col className="reports-table__col-title" />
                      <col className="reports-table__col-type" />
                      <col className="reports-table__col-date" />
                      <col className="reports-table__col-action" />
                    </colgroup>
                    <thead>
                      <tr>
                        <th scope="col">Sr No</th>
                        <th scope="col">Report Name</th>
                        <th scope="col">Report Type</th>
                        <th scope="col">Generated On</th>
                        <th scope="col">Action</th>
                      </tr>
                    </thead>
                    <tbody />
                  </table>
                </div>
                <div className="reports-empty">
                  <span className="reports-empty__icon" aria-hidden="true">▤</span>
                  <h3>No reports yet</h3>
                  <p>Generated reports will appear here once they are available.</p>
                </div>
              </section>
            ) : activeTab === 'help' ? (
              <HelpPage user={user} profile={profile} portalType="Faculty" />
            ) : (
              <section className="student-page-card">
                <h2>{current.label}</h2>
                <p className="student-page-card__description">
                  {institutionTabDescriptions[activeTab]}
                </p>
              </section>
            )
          ) : activeTab === 'profile' ? (
            <UserProfilePage
              user={user}
              profile={profile}
              setProfile={setProfile}
              completion={profileCompletion}
              facultyMode={role !== 'Student' && role !== 'Learner' && role !== 'Learners'}
            />
          ) : activeTab === 'dashboard' ? (
            <>
              <section className="student-page-card student-profile-card">
                <img
                  className="student-profile-card__image"
                  src={profile.image || defaultProfileImage}
                  alt="Profile"
                />
                <div className="student-profile-card__details">
                  <h2>{displayName}</h2>
                  <p className="student-profile-card__role">{role}</p>
                  <p className="student-profile-card__email">
                    {profile.instituteName}
                  </p>
                </div>
              </section>
              <div className="student-stats-grid">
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
                {userCoursesError ? (
                  <FacultyErrorState
                    compact
                    title="Programs could not be loaded"
                    message={userCoursesError}
                    onRetry={handleFacultyRetry}
                  />
                ) : latestPrograms.length ? (
                  <div className="student-latest-programs__grid">
                    {latestPrograms.map((program, index) => (
                      <article className="student-program-card" key={program.id || `${program.title}-${index}`}>
                        <div className="student-program-card__media">
                          <img
                            src={program.image}
                            alt=""
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                        <div className="student-program-card__body">
                          <div className="student-program-card__eyebrow-row">
                            <span className="student-program-card__eyebrow">Latest Program</span>
                            {program.isFacultyProgram && (
                              <span className="student-program-card__fdp-chip">FDP</span>
                            )}
                          </div>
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
                  <FacultyEmptyState
                    compact
                    icon="courses"
                    title="No programs available yet"
                    message={
                      userCoursesReason ||
                      'Programs assigned to your role will appear here when they are published.'
                    }
                  />
                )}
              </section>
            </>
          ) : activeTab === 'courses' ? (
            <section className="student-page-card student-learnings-page">
              <div className="student-card__header">
                <div>
                  <span className="student-card__kicker">Course Catalog</span>
                  <h2>Courses</h2>
                  <p>All courses assigned to your faculty account.</p>
                </div>
              </div>
              {userCoursesError ? (
                <FacultyErrorState
                  compact
                  title="Assigned courses could not be loaded"
                  message={userCoursesError}
                  onRetry={handleFacultyRetry}
                />
              ) : assignedCourses.length ? (
                <div className="student-latest-programs student-learnings">
                  <div className="student-section-heading">
                    <h3>Assigned Courses</h3>
                  </div>
                  <div className="student-latest-programs__grid">
                    {assignedCourses.map((course) => {
                      const enrolled = enrolledCourseIds.includes(course.id)
                      const completion = enrolled
                        ? getCompletionPercentage(
                            course,
                            progressByCourseId[course.id] ?? progressByCourseId[String(course.id)],
                          )
                        : 0
                      const completed = enrolled && completion >= 100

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
                            {course.description && <p>{course.description}</p>}
                            <p className="student-program-card__category">{course.domain}</p>
                            <button
                              className="student-program-card__button"
                              type="button"
                              disabled={!enrolled && enrollingCourseId === course.id}
                              onClick={() =>
                                !enrolled
                                  ? handleOpenCourse(course)
                                  : completed
                                    ? window.location.assign(`/courses/${encodeURIComponent(course.id)}?readOnly=1`)
                                    : handleTabClick('my-learnings')
                              }
                            >
                              {!enrolled && enrollingCourseId === course.id ? (
                                <span className="auth-submit__spinner" aria-hidden="true" />
                              ) : !enrolled ? (
                                'Enroll Now'
                              ) : completed ? (
                                'Completed'
                              ) : (
                                'Go to My Learning'
                              )}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <FacultyEmptyState
                  icon="courses"
                  title="No courses assigned yet"
                  message="Courses assigned to your faculty account will appear here."
                />
              )}
            </section>
          ) : activeTab === 'my-learnings' ? (
            <section className="student-page-card student-learnings-page">
              <div className="student-card__header">
                <div>
                  <span className="student-card__kicker">Course Library</span>
                  <h2>{learningLabel}</h2>
                  <p>Enrolled courses and progress, all in one place.</p>
                </div>
              </div>
              {learningStateError || userCoursesError ? (
                <FacultyErrorState
                  compact
                  title="Your enrolled courses could not be loaded"
                  message={learningStateError || userCoursesError}
                  onRetry={handleFacultyRetry}
                />
              ) : enrolledCourses.length ? (
                <div className="student-latest-programs student-learnings">
                  <div className="student-section-heading">
                    <h3>Enrolled Courses</h3>
                  </div>
                  <div className="student-latest-programs__grid">
                    {displayedEnrolledCourses.map((course) => {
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
                  {enrolledCourses.length > learningVisibleLimit ? (
                    <div className="portal-load-more">
                      <button
                        className="student-program-card__button"
                        type="button"
                        onClick={() => setLearningVisibleLimit((limit) => limit + 9)}
                      >
                        Load more courses
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <FacultyEmptyState
                  icon="courses"
                  title="No enrolled courses yet"
                  message="Browse the dashboard programs and enroll in a course to see it here."
                >
                  <button
                    className="student-program-card__button"
                    type="button"
                    onClick={() => handleTabClick('dashboard')}
                  >
                    Browse Programs
                  </button>
                </FacultyEmptyState>
              )}
            </section>
          ) : activeTab === 'online-session' ? (
            <OnlineSessionsPage />
          ) : activeTab === 'my-certificate' ? (
            <MyCertificatesPage onCertificatesChange={handleCertificatesChange} />
          ) : activeTab === 'training-programs' ? (
            <section className="student-page-card student-learnings-page">
              <div className="student-card__header">
                <div>
                  <span className="student-card__kicker">Faculty Development</span>
                  <h2>Faculty Programs (FDP'S)</h2>
                  <p>Programs assigned to you by the academy team.</p>
                </div>
              </div>
              {userCoursesError ? (
                <FacultyErrorState
                  compact
                  title="Faculty programs could not be loaded"
                  message={userCoursesError}
                  onRetry={handleFacultyRetry}
                />
              ) : assignedFacultyPrograms.length ? (
                <div className="student-latest-programs student-learnings">
                  <div className="student-section-heading">
                    <h3>Assigned Faculty Programs</h3>
                  </div>
                  <div className="student-latest-programs__grid">
                    {assignedFacultyPrograms.map((program) => {
                      const enrolled = enrolledCourseIds.includes(program.id)

                      return (
                        <article className="student-program-card" key={program.id}>
                          <div className="student-program-card__media">
                            <img
                              src={program.imageUrl || facultyProgramImage}
                              alt=""
                              loading="lazy"
                              decoding="async"
                            />
                          </div>
                          <div className="student-program-card__body">
                            <span className="student-program-card__eyebrow">
                              {program.domain || 'Faculty Program'}
                            </span>
                            <h4>{program.title}</h4>
                            {program.description && <p>{program.description}</p>}
                            <p className="student-program-card__category">{program.time}</p>
                            <button
                              className="student-program-card__button"
                              type="button"
                              onClick={() =>
                                enrolled
                                  ? handleTabClick('my-learnings')
                                  : handleOpenCourse(program)
                              }
                              disabled={!enrolled && enrollingCourseId === program.id}
                            >
                              {!enrolled && enrollingCourseId === program.id ? (
                                <span className="auth-submit__spinner" aria-hidden="true" />
                              ) : enrolled ? (
                                'Go to My Learning'
                              ) : (
                                'Enroll Now'
                              )}
                            </button>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                </div>
              ) : (
                <FacultyEmptyState
                  eyebrow="Faculty Programs (FDP'S)"
                  icon="materials"
                  title="No faculty programs assigned yet"
                  message="Faculty programs created in the admin panel will appear here once they are assigned to you."
                />
              )}
            </section>
          ) : activeTab === 'help' ? (
            <HelpPage user={user} profile={profile} />
          ) : (
            <section className="student-page-card">
              <h2>{current.label}</h2>
              <p>This section is being prepared for {role}.</p>
            </section>
          ))} 
        </div>
      </section>
    </main>
  )
}
