import { useCallback, useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import defaultProfileImage from '../assets/default-profile.svg'
import proazureLogo from '../assets/Proazure Academy Logo.png'
import facultyProgramImage from '../assets/faculty-devlopment.jpg'
import UserProfilePage from '../../portal/components/UserProfilePage.jsx'
import InstituteProfilePage from './InstituteProfilePage.jsx'
import MyCertificatesPage from '../../faculty/components/MyCertificatesPage.jsx'
import TrainingProgramsEmpty from '../../components/TrainingProgramsEmpty.jsx'
import HelpPage from '../../components/HelpPage.jsx'
import NotificationBell from '../../components/NotificationBell.jsx'
import OnlineSessionsPage from '../../faculty/components/OnlineSessionsPage.jsx'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import { firebaseAuth } from '../../lib/firebase.js'
import { syncCertificates } from '../../portal/lib/certificates.js'
import {
  approveInstituteFaculty,
  approveInstituteStudent,
  deleteInstituteFaculty,
  deleteInstituteStudent,
  downloadInstituteCourseReport,
  fetchAssignedCourses,
  fetchInstituteFaculty,
  fetchInstituteStudents,
  fetchMyDocuments,
  fetchMyInstituteProfile,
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
import { clearUserSessionStorage, normalizeRole, saveUserRole } from '../lib/dashboardRoutes.js'
import { APPROVAL_STATES, checkInstituteAccess } from '../lib/institutionAccess.js'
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
        { id: 'my-learnings', label: learningLabel, Icon: LearningsIcon },
        { id: 'online-session', label: 'Online Session', Icon: EventsActivitiesIcon },
        { id: 'training-programs', label: 'Training Programs', Icon: TrainingIcon },
        { id: 'my-certificate', label: 'My Certificate', Icon: CertificateIcon },
        { id: 'profile', label: 'Profile', Icon: ProfileIcon },
        { id: 'help', label: 'Help', Icon: HelpIcon },
      ]

  const [user, setUser] = useState(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [latestPrograms, setLatestPrograms] = useState([])
  const [userCourses, setUserCourses] = useState([])
  const [userCoursesLoading, setUserCoursesLoading] = useState(false)
  const [enrolledCourseIds, setEnrolledCourseIds] = useState([])
  const [enrollingCourseId, setEnrollingCourseId] = useState(null)
  const [progressByCourseId, setProgressByCourseId] = useState({})
  const [profile, setProfile] = useState(() => loadUserProfile(firebaseAuth.currentUser))
  const [certificateCount, setCertificateCount] = useState(0)
  const [instituteAssignedCourses, setInstituteAssignedCourses] = useState({
    Student: [],
    Faculty: [],
  })
  const [instituteCoursesLoading, setInstituteCoursesLoading] = useState(true)
  const [instituteCoursesError, setInstituteCoursesError] = useState('')
  const [instituteStudents, setInstituteStudents] = useState([])
  const [instituteStudentsLoading, setInstituteStudentsLoading] = useState(true)
  const [instituteStudentsError, setInstituteStudentsError] = useState('')
  const [downloadingCourseId, setDownloadingCourseId] = useState('')
  const [studentActionId, setStudentActionId] = useState('')
  const [studentActionMessage, setStudentActionMessage] = useState('')
  const [instituteFaculty, setInstituteFaculty] = useState([])
  const [instituteFacultyLoading, setInstituteFacultyLoading] = useState(true)
  const [instituteFacultyError, setInstituteFacultyError] = useState('')
  const [facultyActionId, setFacultyActionId] = useState('')
  const [facultyActionMessage, setFacultyActionMessage] = useState('')
  const [instituteProfile, setInstituteProfile] = useState(null)
  const [instituteProfileLoading, setInstituteProfileLoading] = useState(true)
  const [instituteProfileError, setInstituteProfileError] = useState('')
  const [instituteDocuments, setInstituteDocuments] = useState([])
  const [instituteDocumentsLoading, setInstituteDocumentsLoading] = useState(false)
  const [instituteDocumentsError, setInstituteDocumentsError] = useState('')
  const [openingDocumentId, setOpeningDocumentId] = useState(null)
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
        return syncCertificates(ids, currentUser)
      })
      .then((certificates) => {
        setCertificateCount(normalizeCertificates(certificates).length)
      })
      .catch(() => {})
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
  const instituteProfileSteps = isInstitutionDashboard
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
      ]
    : profileSteps
  const profileComplete = isInstitutionDashboard
    ? instituteProfileSteps.every(Boolean)
    : profileCompletion >= 100
  const isFirstLogin = Boolean(user) && !hasShownProfilePrompt(user)
  const profileGateActive = isFirstLogin && !profileComplete && !instituteProfileLoading
  const enrolledCourses = enrolledCourseIds
    .map((id) => userCourses.find((course) => course.id === id))
    .filter(Boolean)
  const dashboardCards = [
    { id: 'my-learnings', label: learningLabel, count: enrolledCourseIds.length, Icon: LearningsIcon },
    { id: 'training-programs', label: 'Training Programs', count: 0, Icon: TrainingIcon },
    { id: 'my-certificate', label: 'My Certificates', count: certificateCount, Icon: CertificateIcon },
  ]
  const pendingStudentCount = instituteStudents.filter(
    (student) => student.status === 'pending',
  ).length
  const totalAssignedCourses =
    instituteAssignedCourses.Student.length + instituteAssignedCourses.Faculty.length
  const instituteDashboardCards = [
    {
      id: 'student-management',
      label: 'Total Students',
      count: instituteStudents.length,
      loading: instituteStudentsLoading,
      Icon: StudentProgramIcon,
    },
    {
      id: 'faculty',
      label: 'Total Faculty',
      count: instituteFaculty.length,
      loading: instituteFacultyLoading,
      Icon: FacultyManagementIcon,
    },
    {
      id: 'programs-and-trainings',
      label: 'Total Programs',
      count: totalAssignedCourses,
      loading: instituteCoursesLoading,
      Icon: TrainingIcon,
    },
    { id: 'events-and-activities', label: 'Total Events', count: 0, loading: false, Icon: EventsActivitiesIcon },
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

    async function loadUserCourses() {
      try {
        const data = await fetchAssignedCourses(normalizedRole, user)
        if (active) setUserCourses(data.courses || [])
      } catch {
        if (active) setUserCourses([])
      } finally {
        if (active) setUserCoursesLoading(false)
      }
    }

    loadUserCourses()
    return () => {
      active = false
    }
  }, [isInstitutionDashboard, role, user])

  useEffect(() => {
    if (!user || !isInstitutionDashboard) return undefined

    let active = true
    setInstituteCoursesLoading(true)
    setInstituteCoursesError('')

    Promise.all([
      fetchAssignedCourses('Student', user),
      fetchAssignedCourses('Faculty', user),
    ])
      .then(([studentData, facultyData]) => {
        if (!active) return
        setInstituteAssignedCourses({
          Student: studentData.courses || [],
          Faculty: facultyData.courses || [],
        })
      })
      .catch(() => {
        if (active) {
          setInstituteAssignedCourses({ Student: [], Faculty: [] })
          setInstituteCoursesError('Could not load assigned courses.')
        }
      })
      .finally(() => {
        if (active) setInstituteCoursesLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isInstitutionDashboard])

  useEffect(() => {
    setLatestPrograms(
      userCourses.slice(0, 4).map((course) => ({
        id: course.id,
        title: course.title,
        category: course.domain || course.targetRole,
        image: course.imageUrl || facultyProgramImage,
        description: course.description || '',
      })),
    )
  }, [userCourses])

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
    return onAuthStateChanged(firebaseAuth, async (currentUser) => {
      if (!currentUser) {
        window.location.replace('/login')
        return
      }

      if (!currentUser.emailVerified) {
        window.location.replace('/verify-email')
        return
      }

      let idToken
      try {
        idToken = await currentUser.getIdToken()
      } catch (tokenError) {
        if (tokenError?.code === 'auth/id-token-expired' || tokenError?.code === 'auth/user-token-expired') {
          try {
            idToken = await currentUser.getIdToken(true)
          } catch {
            window.location.replace('/login')
            return
          }
        } else {
          window.location.replace('/login')
          return
        }
      }

      setUser(currentUser)
      if (!isInstitutionDashboard) refreshServerState(currentUser)
      saveProfileRoleToDb(getAccountId(currentUser), role).catch(() => {})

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
    })
  }, [role])

  useEffect(() => {
    if (!user) return undefined

    let active = true

    async function verifyApproval() {
      const result = await checkInstituteAccess()
      if (!active) return

      if (result.state === APPROVAL_STATES.approved) {
        saveUserRole(user.email || '', role, user.uid)
        if (result.approval?.instituteName) {
          setProfile((current) => ({
            ...current,
            instituteId: result.approval.instituteId || current.instituteId || '',
            instituteName: result.approval.instituteName || current.instituteName || '',
          }))
        }
        return
      }

      if (result.state === APPROVAL_STATES.pending || result.state === APPROVAL_STATES.error) {
        window.location.replace('/pending-approval')
        return
      }

      window.location.replace('/login')
    }

    verifyApproval()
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
        activeTab !== 'faculty' &&
        activeTab !== 'reports' &&
        activeTab !== 'programs-and-trainings')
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
    if (!user || !isInstitutionDashboard) return undefined

    let active = true

    fetchMyInstituteProfile(user)
      .then((profile) => {
        if (active) {
          setInstituteProfile(profile)
          setInstituteProfileError('')
        }
      })
      .catch((error) => {
        if (active) setInstituteProfileError(error?.message || 'Could not load your institute profile.')
      })
      .finally(() => {
        if (active) setInstituteProfileLoading(false)
      })

    return () => {
      active = false
    }
  }, [user, isInstitutionDashboard])

  useEffect(() => {
    if (!user || !isInstitutionDashboard || activeTab !== 'profile') {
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
          setInstituteProfileError(error?.message || 'Could not load your institute profile.')
        }
      })
      .finally(() => {
        if (active) setInstituteProfileLoading(false)
      })

    return () => {
      active = false
      setInstituteProfileLoading(false)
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

  async function handleDownloadCourseReport(courseId) {
    if (!user || !courseId) return
    setDownloadingCourseId(String(courseId))
    try {
      await downloadInstituteCourseReport(courseId, user)
    } catch (error) {
      window.alert(error?.message || 'Could not generate the report.')
    } finally {
      setDownloadingCourseId('')
    }
  }

  useEffect(() => {
    if (isFirstLogin && profileComplete && !instituteProfileLoading && user) {
      markProfilePromptShown(user)
    }
  }, [isFirstLogin, profileComplete, instituteProfileLoading, user])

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

  async function handleDocumentAction(event, record, view) {
    event.preventDefault()
    const recordId = String(record?.id || record?._id || '')
    setOpeningDocumentId(recordId)
    try {
      await openDocumentFile(record, { view, user })
    } catch (actionError) {
      window.alert(actionError?.message || 'Document could not be opened.')
    } finally {
      setOpeningDocumentId(null)
    }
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

    setActiveTab(id)
    setTabInUrl(id)
    window.localStorage.setItem(tabStorageKey, id)
    setSidebarOpen(false)
  }

  function renderAssignedCourseSection(title, courses, options = {}) {
    const { showDownload = false, showView = false } = options
    return (
      <div className="student-latest-programs">
        <div className="student-section-heading">
          <h3>{title}</h3>
        </div>
        {courses.length ? (
          <div className="student-latest-programs__grid">
            {courses.map((course) => (
              <article className="student-program-card" key={course.id}>
                <div className="student-program-card__media">
                  <img src={course.imageUrl || facultyProgramImage} alt="" />
                </div>
                <div className="student-program-card__body">
                  <span className="student-program-card__eyebrow">
                    {course.targetRole || 'Course'}
                  </span>
                  <h4>{course.title}</h4>
                  {course.description && <p>{course.description}</p>}
                  <p className="student-program-card__category">{course.domain}</p>
                  {showView && (
                    <button
                      className="student-program-card__button"
                      type="button"
                      onClick={() =>
                        window.location.assign(
                          `/courses/${encodeURIComponent(course.id)}?instituteView=1`,
                        )
                      }
                    >
                      View Course
                    </button>
                  )}
                  {showDownload && (
                    <button
                      className="student-program-card__button"
                      type="button"
                      disabled={downloadingCourseId === String(course.id)}
                      onClick={() => handleDownloadCourseReport(course.id)}
                    >
                      {downloadingCourseId === String(course.id) ? 'Generating PDF...' : 'Download PDF Report'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="student-learnings-empty">No courses assigned to this group yet.</p>
        )}
      </div>
    )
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
    (isInstitutionDashboard
      ? (['dashboard', 'student-management', 'faculty'].includes(activeTab) &&
          (instituteStudentsLoading || instituteFacultyLoading)) ||
        (activeTab === 'profile' && instituteProfileLoading) ||
        (activeTab === 'documents' && instituteDocumentsLoading)
      : userCoursesLoading)

  return (
    <main className={`user-dashboard${isInstitutionDashboard ? ' institution-dashboard' : ''}`}>
      {sidebarOpen && (
        <button
          className="student-overlay"
          type="button"
          aria-label="Close navigation"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`student-sidebar${sidebarOpen ? ' student-sidebar--open' : ''}`}>
        <a className="student-sidebar__brand" href="/dashboard/institutions-educators" aria-label="ProAzure Academy dashboard">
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
          {!isInstitutionDashboard && dashboardLoading && <DashboardPageLoader />}
          {isInstitutionDashboard ? (
            activeTab === 'profile' ? (
              <InstituteProfilePage
                user={user}
                instituteProfile={instituteProfile}
                loading={instituteProfileLoading}
                error={instituteProfileError}
                onSaved={(saved) => {
                  setInstituteProfile(saved)
                  setInstituteProfileError('')
                }}
              />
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
                  {instituteDashboardCards.map(({ id, label, count, loading: cardLoading, Icon }) => (
                    <button
                      className="student-stat-card"
                      key={id}
                      type="button"
                      onClick={() => handleTabClick(id)}
                    >
                      <Icon />
                      <strong>
                        {cardLoading ? (
                          <i className="student-stat-card__spinner" role="status" aria-label="Loading" />
                        ) : (
                          count
                        )}
                      </strong>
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
                                  aria-disabled={openingDocumentId === String(document.id || document._id)}
                                >
                                  {openingDocumentId === String(document.id || document._id)
                                    ? 'Loading...'
                                    : 'View'}
                                </a>
                                <a
                                  className="documents-table__button documents-table__button--download"
                                  href={document.fileUrl || '#'}
                                  download={document.fileName || document.title}
                                  onClick={(event) => handleDocumentAction(event, document, false)}
                                >
                                  {openingDocumentId === String(document.id || document._id)
                                    ? 'Loading...'
                                    : 'Download'}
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
                  <h2>Reports & Attendance</h2>
                  <p className="student-page-card__description">
                    Download course enrollment reports for your institution.
                  </p>
                </div>
                {instituteCoursesLoading ? (
                  <LoadingSpinner label="Loading assigned courses..." compact />
                ) : instituteCoursesError ? (
                  <p className="contact-form__error" role="alert">
                    {instituteCoursesError}
                  </p>
                ) : !totalAssignedCourses ? (
                  <div className="documents-empty">
                    <span className="documents-empty__icon" aria-hidden="true">▤</span>
                    <h3>No courses assigned yet</h3>
                    <p>
                      Courses assigned to students or faculty for your institute will appear here
                      once an administrator assigns them.
                    </p>
                  </div>
                ) : (
                  <div className="institution-assigned-courses">
                    {renderAssignedCourseSection(
                      'Courses Assigned to Students',
                      instituteAssignedCourses.Student,
                      { showDownload: true },
                    )}
                    {renderAssignedCourseSection(
                      'Courses Assigned to Faculty',
                      instituteAssignedCourses.Faculty,
                      { showDownload: true },
                    )}
                  </div>
                )}
              </section>
            ) : activeTab === 'programs-and-trainings' ? (
              <section className="student-page-card">
                <div className="reports-page__header">
                  <h2>Programs and Trainings</h2>
                  <p className="student-page-card__description">
                    Courses assigned to students and faculty for your institute.
                  </p>
                </div>
                {instituteCoursesLoading ? (
                  <LoadingSpinner label="Loading assigned courses..." compact />
                ) : instituteCoursesError ? (
                  <p className="contact-form__error" role="alert">
                    {instituteCoursesError}
                  </p>
                ) : !totalAssignedCourses ? (
                  <div className="documents-empty">
                    <span className="documents-empty__icon" aria-hidden="true">▤</span>
                    <h3>No courses assigned yet</h3>
                    <p>
                      Courses assigned to students or faculty for your institute will appear here
                      once an administrator assigns them.
                    </p>
                  </div>
                ) : (
                  <div className="institution-assigned-courses">
                    {renderAssignedCourseSection(
                      'Courses Assigned to Students',
                      instituteAssignedCourses.Student,
                      { showView: true },
                    )}
                    {renderAssignedCourseSection(
                      'Courses Assigned to Faculty',
                      instituteAssignedCourses.Faculty,
                      { showView: true },
                    )}
                  </div>
                )}
              </section>
            ) : activeTab === 'help' ? (
              <HelpPage user={user} profile={profile} portalType="Institute" />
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
                    {profile.email || user?.email}
                  </p>
                </div>
              </section>
              <div className="student-stats-grid">
                {dashboardCards.map(({ id, label, count, Icon }) => (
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
              <section className="student-latest-programs">
                <div className="student-section-heading">
                  <h3>Latest Programs</h3>
                </div>
                {latestPrograms.length ? (
                  <div className="student-latest-programs__grid">
                    {latestPrograms.map((program, index) => (
                      <article className="student-program-card" key={program.id || `${program.title}-${index}`}>
                        <div className="student-program-card__media">
                          <img src={program.image} alt="" />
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
                  <p className="student-learnings-empty">No programs are available for this role yet.</p>
                )}
              </section>
            </>
          ) : activeTab === 'my-learnings' ? (
            <section className="student-page-card student-learnings-page">
              <h2>{learningLabel}</h2>
              {enrolledCourses.length ? (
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
                            <img src={course.imageUrl || facultyProgramImage} alt="" />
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
                <div className="student-learnings-empty">
                  <h3>No enrolled courses yet</h3>
                  <p>Browse the dashboard programs and enroll in a course to see it here.</p>
                  <button
                    className="student-program-card__button"
                    type="button"
                    onClick={() => handleTabClick('dashboard')}
                  >
                    Browse Programs
                  </button>
                </div>
              )}
            </section>
          ) : activeTab === 'online-session' ? (
            <OnlineSessionsPage />
          ) : activeTab === 'my-certificate' ? (
            <MyCertificatesPage onCertificatesChange={handleCertificatesChange} />
          ) : activeTab === 'training-programs' ? (
            <TrainingProgramsEmpty />
          ) : activeTab === 'help' ? (
            <HelpPage user={user} profile={profile} />
          ) : (
            <section className="student-page-card">
              <h2>{current.label}</h2>
              <p>This section is being prepared for {role}.</p>
            </section>
          )}
        </div>
      </section>
    </main>
  )
}
