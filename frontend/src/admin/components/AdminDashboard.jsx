import { useEffect, useRef, useState } from 'react'
import ContentBlockEditor, { createSection, ensureUniqueSectionIds } from '../../components/ContentBlockEditor.jsx'
import DashboardPageLoader from '../../components/DashboardPageLoader.jsx'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import PlacementsTab from './PlacementsTab.jsx'
import ExecutiveAbout from '../../components/ExecutiveAbout.jsx'
import {
  addAward,
  addCourse,
  addInstitute,
  addInstituteCollaboration,
  addInstituteProfile,
  addInitiativeProgram,
  addNews,
  addPartner,
  addTeamMember,
  addUniversity,
  approveRegistration,
  clearAdminToken,
  deleteAdminUser,
  deleteAdminNotification,
  deleteAward,
  deleteCourse,
  deleteInstitute,
  deleteInstituteCollaboration,
  deleteInstituteProfile,
  deleteInstituteProfileLogo,
  deleteInitiativeFramework,
  deleteInitiativeProgram,
  deleteNews,
  deletePartner,
  deleteTeamMember,
  deleteUniversity,
  assignCourse,
  assignOnlineSession,
  createAdminNotification,
  createOnlineSession,
  deleteCourseAssignment,
  deleteDocument,
  deleteOnlineSession,
  fetchAdminUsers,
  fetchAdminNotifications,
  fetchAwards,
  fetchCourse,
  fetchCourseAssignments,
  fetchCourses,
  fetchDocuments,
  fetchProgrammingQuestions,
  fetchInstitutes,
  fetchInstituteCollaborations,
  fetchInstituteProfiles,
  fetchInitiative,
  fetchNews,
  fetchOnlineSessions,
  fetchPartners,
  fetchRegistrations,
  fetchSupportTickets,
  fetchTeamMembers,
  fetchUniversities,
  isAdminAuthenticated,
  logoutAdmin,
  openDocumentFile,
  rejectRegistration,
  setAdminUserActive,
  updateAward,
  updateCourse,
  updateInitiativeProgram,
  updateInstitute,
  updateInstituteCollaboration,
  updateNews,
  updateInstituteProfile,
  updatePartner,
  updateTeamMember,
  updateUniversity,
  updateSupportTicketStatus,
  replySupportTicket,
  uploadDocument,
  uploadInitiativeFramework,
} from '../lib/executiveTeam.js'
import { normalizeRole } from '../lib/dashboardRoutes.js'
import { getTabFromUrl, setTabInUrl } from '../../lib/userData.js'
import proazureLogo from '../assets/Proazure Academy Logo.png'

function OverviewIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

function TeamIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3A4.5 4.5 0 0 1 15 18.5V20" />
      <path d="M17 11a3 3 0 1 0-1-5.8" />
      <path d="M18 20v-1.2a4 4 0 0 0-2-3.5" />
    </svg>
  )
}

function AwardsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="9" r="5.5" />
      <path d="M8.5 13.5 7 21l5-2.6 5 2.6-1.5-7.5" />
      <path d="m9.4 9 1.8 1.8 3.4-3.5" />
    </svg>
  )
}

function PartnersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21h18" />
      <path d="M5 21V8l7-4 7 4v13" />
      <path d="M9 21v-5h6v5" />
      <path d="M9 10h1M14 10h1" />
    </svg>
  )
}

function UniversityIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m2 9 10-6 10 6-10 6z" />
      <path d="M6 11v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
      <path d="M22 9v6" />
    </svg>
  )
}

function NotificationIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
      <path d="M10 21h4" />
    </svg>
  )
}

function SupportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  )
}

function InstituteProfileIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="2.2" />
      <path d="M5.5 16.5c.6-2 1.9-3 3.5-3s2.9 1 3.5 3" />
      <path d="M15 9h4M15 13h4" />
    </svg>
  )
}

function AddInstituteIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21h18" />
      <path d="M5 21V6l7-3 7 3v15" />
      <path d="M9 21v-5h6v5" />
      <path d="M12 8v5M9.5 10.5h5" />
    </svg>
  )
}

function InitiativesIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20h16" />
      <path d="M6 20V9l6-5 6 5v11" />
      <path d="M10 20v-5h4v5" />
      <path d="M9 10h6" />
    </svg>
  )
}

function CoursesIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16" />
      <path d="M9 8h7M9 12h7" />
    </svg>
  )
}

function AssignCourseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z" />
      <path d="M4 5.5v16" />
      <path d="M9 8h7M9 12h4" />
      <path d="m16 15 1.5 1.5L21 13" />
    </svg>
  )
}

function ApprovalsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 4h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h2z" />
      <path d="m8.5 13 2.2 2.2 4.8-5" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 20v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 18.5V20" />
      <circle cx="10" cy="8" r="3.3" />
      <path d="M17 11a3 3 0 1 0-1.2-5.8" />
      <path d="M20 20v-1.5a3.5 3.5 0 0 0-2.4-3.3" />
    </svg>
  )
}

function OnlineSessionIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m10 9 5 3-5 3z" />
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

function ReportsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 3h14v18H5z" />
      <path d="M9 17v-5M13 17V7M17 17v-8" />
      <path d="M8 3h8" />
    </svg>
  )
}

function NewsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5h13a2 2 0 0 1 2 2v12H6a2 2 0 0 1-2-2z" />
      <path d="M8 9h7M8 13h7M8 17h4M19 8h2v9a2 2 0 0 1-2 2" />
    </svg>
  )
}

const initiatives = [
  {
    title: 'Faculty Excellence & Development',
    slug: 'faculty-development',
    description: 'Training and development programs for faculty members.',
  },
  {
    title: 'Entrepreneurship & Innovation',
    slug: 'entrepreneurship-development',
    description: 'Building an ecosystem for ideas, startups and innovation.',
  },
  {
    title: 'Research, Innovation & Publications',
    slug: 'research-and-publications',
    description: 'Encouraging research output and quality publications.',
  },
  {
    title: 'Digital Literacy & Transformation',
    slug: 'digital-empowerment',
    description: 'Bridging the digital divide through technology awareness.',
  },
  {
    title: 'Industry-Institute Collaboration',
    slug: 'industry-institute-interaction',
    description: 'Connecting academia with industry needs and opportunities.',
  },
]

const courseDomains = [
  'Institute Collaboration',
  'Technology Training',
  'Faculty Development',
  'Industry Interaction',
  'Student Career Services',
  'Projects & Innovation',
]

const approvalRoles = ['Institutions and Educators']

const navItems = [
  { id: 'dashboard', label: 'Dashboard', Icon: OverviewIcon, title: 'Dashboard', subtitle: 'Overview of admin activity and quick links.' },
  { id: 'notifications', label: 'Notifications', Icon: NotificationIcon, title: 'Notifications', subtitle: 'Send and manage dashboard notifications.' },
  { id: 'support-tickets', label: 'Support Tickets', Icon: SupportIcon, title: 'Support Tickets', subtitle: 'Manage support tickets from all portals.' },
  { id: 'executive-team', label: 'Executive Team', Icon: TeamIcon, title: 'Executive Team', subtitle: 'Manage the team shown on the website.' },
  { id: 'awards-certificates', label: 'Awards & Certificates', Icon: AwardsIcon, title: 'Awards & Certificates', subtitle: 'Manage awards and certificates shown on the website.' },
  { id: 'news', label: 'News & Press Releases', Icon: NewsIcon, title: 'News & Press Releases', subtitle: 'Create and manage news posts shown on the website.' },
  { id: 'corporate-partners', label: 'Technology Ecosystem', Icon: PartnersIcon, title: 'Technology Ecosystem', subtitle: 'Manage partner logos and names shown on the website.' },
  { id: 'placements', label: 'Placements', Icon: PartnersIcon, title: 'Placements', subtitle: 'Manage placement company logos shown on the website.' },
  { id: 'nodal-universities', label: 'University Partner', Icon: UniversityIcon, title: 'University Partner', subtitle: 'Manage university partner logos and names shown on the website.' },
  { id: 'institute-collaboration', label: 'Institute Collaboration', Icon: UniversityIcon, title: 'Institute Collaboration', subtitle: 'Manage institute collaboration logos shown in the website marquee.' },
]

const ADMIN_TAB_KEY = 'proazure-admin-active-tab'

function getInitialTab() {
  const urlTab = getTabFromUrl(navItems.map((item) => item.id))
  return urlTab || 'dashboard'
}

function isSelectedFile(value) {
  return typeof File !== 'undefined' && value instanceof File && value.size > 0 && Boolean(value.name)
}

function isValidCourseDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))
}

function getMissingCourseFields(values, { requireBanner = false } = {}) {
  const missing = []

  if (requireBanner && !isSelectedFile(values.banner)) missing.push('banner image')
  if (!values.title) missing.push('title')
  if (!values.description) missing.push('description')
  if (!values.domain) missing.push('domain')
  const chapterCount = Number(values.chapters)
  if (!Number.isInteger(chapterCount) || chapterCount < 1) missing.push('chapters')
  if (!values.time) missing.push('time')
  if (values.startDate && !isValidCourseDate(values.startDate)) missing.push('a valid start date')
  if (values.endDate && !isValidCourseDate(values.endDate)) missing.push('a valid end date')

  return missing
}

const USERS_PAGE_SIZE = 50
const TICKETS_PAGE_SIZE = 50
const NOTIFICATIONS_PAGE_SIZE = 50

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState(getInitialTab)
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [editingMember, setEditingMember] = useState(null)
  const [profileMember, setProfileMember] = useState(null)
  const [profileAbout, setProfileAbout] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [awards, setAwards] = useState([])
  const [awardsLoading, setAwardsLoading] = useState(true)
  const [awardsLoadError, setAwardsLoadError] = useState('')
  const [supportTickets, setSupportTickets] = useState([])
  const [supportTicketsLoading, setSupportTicketsLoading] = useState(false)
  const [supportTicketsError, setSupportTicketsError] = useState('')
  const [supportTicketsHasMore, setSupportTicketsHasMore] = useState(false)
  const [supportTicketsPage, setSupportTicketsPage] = useState(1)
  const [supportTicketsLoadingMore, setSupportTicketsLoadingMore] = useState(false)
  const [selectedSupportTicket, setSelectedSupportTicket] = useState(null)
  const [supportReplyMessage, setSupportReplyMessage] = useState('')
    const [supportStatusMessage, setSupportStatusMessage] = useState('')
  const [supportStatusDraft, setSupportStatusDraft] = useState('Open')
  const [supportReplying, setSupportReplying] = useState(false)
  const [supportStatusUpdating, setSupportStatusUpdating] = useState(false)
  const [adminNotifications, setAdminNotifications] = useState([])
  const [adminNotificationsLoading, setAdminNotificationsLoading] = useState(false)
  const [adminNotificationsError, setAdminNotificationsError] = useState('')
  const [adminNotificationsHasMore, setAdminNotificationsHasMore] = useState(false)
  const [adminNotificationsPage, setAdminNotificationsPage] = useState(1)
  const [adminNotificationsLoadingMore, setAdminNotificationsLoadingMore] = useState(false)
  const [notificationForm, setNotificationForm] = useState({
    title: '',
    message: '',
    category: 'General',
    recipientType: 'students',
    instituteId: '',
    instituteTarget: 'students',
    actionLink: '',
  })
  const [notificationSending, setNotificationSending] = useState(false)
  const [notificationSuccess, setNotificationSuccess] = useState('')
  const [toast, setToast] = useState(null)
  const [awardPhoto, setAwardPhoto] = useState(null)
  const [awardPreview, setAwardPreview] = useState('')
  const [editingAward, setEditingAward] = useState(null)
  const [newsItems, setNewsItems] = useState([])
  const [newsLoading, setNewsLoading] = useState(true)
  const [newsLoadError, setNewsLoadError] = useState('')
  const [newsSaving, setNewsSaving] = useState(false)
  const [editingNews, setEditingNews] = useState(null)
  const [newsPhoto, setNewsPhoto] = useState(null)
  const [newsPreview, setNewsPreview] = useState('')
  const [partners, setPartners] = useState([])
  const [partnersLoading, setPartnersLoading] = useState(true)
  const [partnersLoadError, setPartnersLoadError] = useState('')
  const [partnerPhoto, setPartnerPhoto] = useState(null)
  const [partnerPreview, setPartnerPreview] = useState('')
  const [editingPartner, setEditingPartner] = useState(null)
  const [universities, setUniversities] = useState([])
  const [universitiesLoading, setUniversitiesLoading] = useState(true)
  const [universitiesLoadError, setUniversitiesLoadError] = useState('')
  const [universitySaving, setUniversitySaving] = useState(false)
  const [editingUniversity, setEditingUniversity] = useState(null)
  const [universityPhoto, setUniversityPhoto] = useState(null)
  const [universityPreview, setUniversityPreview] = useState('')
  const [collaborationInstitutes, setCollaborationInstitutes] = useState([])
  const [collaborationInstitutesLoading, setCollaborationInstitutesLoading] = useState(true)
  const [collaborationInstitutesLoadError, setCollaborationInstitutesLoadError] = useState('')
  const [collaborationSaving, setCollaborationSaving] = useState(false)
  const [editingCollaboration, setEditingCollaboration] = useState(null)
  const [collaborationPhoto, setCollaborationPhoto] = useState(null)
  const [collaborationPreview, setCollaborationPreview] = useState('')
  const [instituteProfiles, setInstituteProfiles] = useState([])
  const [instituteProfilesLoading, setInstituteProfilesLoading] = useState(true)
  const [instituteProfilesLoadError, setInstituteProfilesLoadError] = useState('')
  const [instituteModalOpen, setInstituteModalOpen] = useState(false)
  const [instituteId, setInstituteId] = useState('')
  const [editingInstituteProfile, setEditingInstituteProfile] = useState(null)
  const [instituteLogo, setInstituteLogo] = useState(null)
  const [instituteLogoPreview, setInstituteLogoPreview] = useState('')
  const [instituteSaving, setInstituteSaving] = useState(false)
  const [instituteLogoDeleting, setInstituteLogoDeleting] = useState(false)
  const [instituteError, setInstituteError] = useState('')
  const [instituteSuccess, setInstituteSuccess] = useState('')
  const [instituteDeletingId, setInstituteDeletingId] = useState('')
  const [institutes, setInstitutes] = useState([])
  const [institutesLoading, setInstitutesLoading] = useState(true)
  const [institutesLoadError, setInstitutesLoadError] = useState('')
  const [newInstituteName, setNewInstituteName] = useState('')
  const [newInstituteSaving, setNewInstituteSaving] = useState(false)
  const [newInstituteError, setNewInstituteError] = useState('')
  const [newInstituteSuccess, setNewInstituteSuccess] = useState('')
  const [newInstituteDeletingId, setNewInstituteDeletingId] = useState('')
  const [editingInstituteNameId, setEditingInstituteNameId] = useState('')
  const [editingInstituteNameValue, setEditingInstituteNameValue] = useState('')
  const [editingInstituteNameSaving, setEditingInstituteNameSaving] = useState(false)
  const [selectedDocumentInstitute, setSelectedDocumentInstitute] = useState('')
  const [documentModalOpen, setDocumentModalOpen] = useState(false)
  const [documentTitle, setDocumentTitle] = useState('')
  const [documentFile, setDocumentFile] = useState(null)
  const [documentFileName, setDocumentFileName] = useState('')
  const [documentError, setDocumentError] = useState('')
  const [documentSaving, setDocumentSaving] = useState(false)
  const [adminDocuments, setAdminDocuments] = useState([])
  const [adminDocumentsLoading, setAdminDocumentsLoading] = useState(false)
  const [adminDocumentsLoadError, setAdminDocumentsLoadError] = useState('')
  const [deletingDocumentId, setDeletingDocumentId] = useState(null)
  const [openingDocumentId, setOpeningDocumentId] = useState(null)
  const [assignCourseInstitute, setAssignCourseInstitute] = useState('')
  const [assignCourseRole, setAssignCourseRole] = useState('')
  const [courseAssignments, setCourseAssignments] = useState([])
  const [courseAssignmentsLoading, setCourseAssignmentsLoading] = useState(true)
  const [courseAssignmentsError, setCourseAssignmentsError] = useState('')
  const [assignCourseDates, setAssignCourseDates] = useState({})
  const [assignCourseSavingId, setAssignCourseSavingId] = useState('')
  const [assignCourseMessage, setAssignCourseMessage] = useState('')
  const [selectedInitiative, setSelectedInitiative] = useState(null)
  const [initiativeData, setInitiativeData] = useState(null)
  const [initiativeLoading, setInitiativeLoading] = useState(false)
  const [initiativeLoadError, setInitiativeLoadError] = useState('')
  const [frameworkPhoto, setFrameworkPhoto] = useState(null)
  const [frameworkPreview, setFrameworkPreview] = useState('')
  const [frameworkSaving, setFrameworkSaving] = useState(false)
  const [programSaving, setProgramSaving] = useState(false)
  const [editingProgramId, setEditingProgramId] = useState(null)
  const [editingProgramName, setEditingProgramName] = useState('')
  const [newProgramName, setNewProgramName] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [saving, setSaving] = useState(false)
  const [awardSaving, setAwardSaving] = useState(false)
  const [partnerSaving, setPartnerSaving] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [courseModalOpen, setCourseModalOpen] = useState(false)
  const [courses, setCourses] = useState([])
  const [coursesLoading, setCoursesLoading] = useState(true)
  const [editingChaptersCourse, setEditingChaptersCourse] = useState(null)
    const [programmingQuestions, setProgrammingQuestions] = useState([])

  useEffect(() => {
    if (!isAdminAuthenticated()) return
    let active = true
    fetchProgrammingQuestions({})
      .then((data) => {
        if (active) setProgrammingQuestions(data.questions || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return
    if (!courseModalOpen && !editingChaptersCourse) return
    let active = true
    fetchProgrammingQuestions({})
      .then((data) => {
        if (active) setProgrammingQuestions(data.questions || [])
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [courseModalOpen, editingChaptersCourse])

  const [coursesLoadError, setCoursesLoadError] = useState('')
  const [courseSaving, setCourseSaving] = useState(false)
  const [courseError, setCourseError] = useState('')
  const [courseSuccess, setCourseSuccess] = useState('')
  const [courseStep, setCourseStep] = useState('details')
  const [chapterCount, setChapterCount] = useState(0)
  const [activeChapter, setActiveChapter] = useState(1)
  const [courseDraft, setCourseDraft] = useState(null)
  const [chapterContentBlocks, setChapterContentBlocks] = useState([])
  const [chapterSections, setChapterSections] = useState([])
  const [chapterQuizzes, setChapterQuizzes] = useState([])
  const [newChapterDrafts, setNewChapterDrafts] = useState([])
  const [editingCourse, setEditingCourse] = useState(null)
  const [courseDeletingId, setCourseDeletingId] = useState(null)

  const [chapterDrafts, setChapterDrafts] = useState([])
  const [savedChapterDetails, setSavedChapterDetails] = useState({})
  const [registrations, setRegistrations] = useState([])
  const [registrationsLoading, setRegistrationsLoading] = useState(true)
  const [registrationsLoadError, setRegistrationsLoadError] = useState('')
  const [approvalBusyId, setApprovalBusyId] = useState('')
  const [approvalSuccess, setApprovalSuccess] = useState('')
  const [users, setUsers] = useState([])
  const [usersLoading, setUsersLoading] = useState(true)
  const [usersLoadError, setUsersLoadError] = useState('')
  const [usersHasMore, setUsersHasMore] = useState(false)
  const [usersPage, setUsersPage] = useState(1)
  const [usersLoadingMore, setUsersLoadingMore] = useState(false)
  const [userSearch, setUserSearch] = useState('')
  const [userRoleFilter, setUserRoleFilter] = useState('all')
  const [userStatusFilter, setUserStatusFilter] = useState('all')
  const [userBusyId, setUserBusyId] = useState('')
  const [userSuccess, setUserSuccess] = useState('')
  const [onlineSessions, setOnlineSessions] = useState([])
  const [onlineSessionsLoading, setOnlineSessionsLoading] = useState(true)
  const [sessionForm, setSessionForm] = useState({
    title: '',
    banner: '',
    description: '',
    date: '',
    time: '',
    meetingLink: '',
  })
  const [sessionModalOpen, setSessionModalOpen] = useState(false)
  const [sessionSaving, setSessionSaving] = useState(false)
  const [sessionError, setSessionError] = useState('')
  const [sessionSuccess, setSessionSuccess] = useState('')
  const [assignmentSession, setAssignmentSession] = useState(null)
  const [assignmentInstituteIds, setAssignmentInstituteIds] = useState([])
  const [assignmentRole, setAssignmentRole] = useState('')
  const [assignmentSaving, setAssignmentSaving] = useState(false)
  const [assignmentError, setAssignmentError] = useState('')
  const formRef = useRef(null)
  const fileInputRef = useRef(null)
  const awardFormRef = useRef(null)
  const awardFileInputRef = useRef(null)
  const partnerFormRef = useRef(null)
  const partnerFileInputRef = useRef(null)
  const newsFormRef = useRef(null)
  const newsFileInputRef = useRef(null)
  const universityFormRef = useRef(null)
  const universityFileInputRef = useRef(null)
  const collaborationFormRef = useRef(null)
  const collaborationFileInputRef = useRef(null)
  const frameworkFormRef = useRef(null)
  const frameworkFileInputRef = useRef(null)
  const instituteLogoInputRef = useRef(null)

  useEffect(() => {
    if (!isAdminAuthenticated()) {
      window.location.replace('/admin/login')
      return
    }

    const handlePageShow = () => {
      if (!isAdminAuthenticated()) window.location.replace('/admin/login')
    }
    window.addEventListener('pageshow', handlePageShow)
    return () => window.removeEventListener('pageshow', handlePageShow)
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchTeamMembers()
      .then((data) => {
        if (active) setMembers(data.members || [])
      })
      .catch((requestError) => {
        if (active) setLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchRegistrations()
      .then((data) => {
        if (active) setRegistrations(data.registrations || [])
      })
      .catch((requestError) => {
        if (active) setRegistrationsLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setRegistrationsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (activeTab !== 'support-tickets' || !isAdminAuthenticated()) return undefined

    let active = true
    setSupportTicketsLoading(true)
    setSupportTicketsError('')

    fetchSupportTickets({ page: 1, limit: TICKETS_PAGE_SIZE })
      .then((data) => {
        if (!active) return
        setSupportTickets(data.tickets)
        setSupportTicketsHasMore(Boolean(data.pagination?.hasMore))
        setSupportTicketsPage(1)
      })
      .catch((requestError) => {
        if (active) setSupportTicketsError(requestError?.message || 'Could not load support tickets.')
      })
      .finally(() => {
        if (active) setSupportTicketsLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== 'users' || !isAdminAuthenticated()) return undefined

    let active = true
    const timer = window.setTimeout(() => {
      setUsersLoading(true)
      setUsersLoadError('')

      fetchAdminUsers({
        search: userSearch.trim(),
        role: userRoleFilter === 'all' ? '' : userRoleFilter,
        status: userStatusFilter === 'all' ? '' : userStatusFilter,
        page: 1,
        limit: USERS_PAGE_SIZE,
      })
        .then((data) => {
          if (!active) return
          setUsers(data.users)
          setUsersHasMore(Boolean(data.pagination?.hasMore))
          setUsersPage(1)
        })
        .catch((requestError) => {
          if (active) setUsersLoadError(requestError.message)
        })
        .finally(() => {
          if (active) setUsersLoading(false)
        })
    }, 250)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [activeTab, userSearch, userRoleFilter, userStatusFilter])

  useEffect(() => {
    if (activeTab !== 'notifications' || !isAdminAuthenticated()) return undefined

    let active = true
    setAdminNotificationsLoading(true)
    setAdminNotificationsError('')

    fetchAdminNotifications({ page: 1, limit: NOTIFICATIONS_PAGE_SIZE })
      .then((data) => {
        if (!active) return
        setAdminNotifications(data.notifications)
        setAdminNotificationsHasMore(Boolean(data.pagination?.hasMore))
        setAdminNotificationsPage(1)
      })
      .catch((requestError) => {
        if (active) setAdminNotificationsError(requestError?.message || 'Could not load notifications.')
      })
      .finally(() => {
        if (active) setAdminNotificationsLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab])

  useEffect(() => {
    if (!toast) return undefined
    const timer = window.setTimeout(() => setToast(null), 4000)
    return () => window.clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchAwards()
      .then((data) => {
        if (active) setAwards(data.awards || [])
      })
      .catch((requestError) => {
        if (active) setAwardsLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setAwardsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchPartners()
      .then((data) => {
        if (active) setPartners(data.partners || [])
      })
      .catch((requestError) => {
        if (active) setPartnersLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setPartnersLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchNews()
      .then((data) => {
        if (active) setNewsItems(data.news || [])
      })
      .catch((requestError) => {
        if (active) setNewsLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setNewsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchInstituteCollaborations()
      .then((data) => {
        if (active) setCollaborationInstitutes(data.institutes || [])
      })
      .catch((requestError) => {
        if (active) setCollaborationInstitutesLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setCollaborationInstitutesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdminAuthenticated()) return

    let active = true
    fetchUniversities()
      .then((data) => {
        if (active) setUniversities(data.universities || [])
      })
      .catch((requestError) => {
        if (active) setUniversitiesLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setUniversitiesLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (activeTab !== 'institute-profile' || !isAdminAuthenticated()) return undefined

    let active = true
    setInstituteProfilesLoading(true)
    setInstituteProfilesLoadError('')

    fetchInstituteProfiles()
      .then((data) => {
        if (active) setInstituteProfiles(data)
      })
      .catch((requestError) => {
        if (active) setInstituteProfilesLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setInstituteProfilesLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab])

  useEffect(() => {
    if (
      !['add-institutes', 'assign-course', 'online-sessions'].includes(activeTab) ||
      !isAdminAuthenticated()
    ) {
      return undefined
    }

    let active = true
    setInstitutesLoading(true)
    setInstitutesLoadError('')

    fetchInstitutes()
      .then((data) => {
        if (active) setInstitutes(data)
      })
      .catch((requestError) => {
        if (active) setInstitutesLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setInstitutesLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== 'online-sessions' || !isAdminAuthenticated()) {
      setOnlineSessions([])
      return undefined
    }

    let active = true
    setOnlineSessionsLoading(true)
    fetchOnlineSessions()
      .then((data) => {
        if (active) setOnlineSessions(data)
      })
      .catch((requestError) => {
        if (active) setSessionError(requestError.message || 'Could not load online sessions.')
      })
      .finally(() => {
        if (active) setOnlineSessionsLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab])

  useEffect(() => {
    if (activeTab !== 'documents' || !isAdminAuthenticated() || !selectedDocumentInstitute) {
      setAdminDocuments([])
      setAdminDocumentsLoadError('')
      return undefined
    }

    let active = true
    setAdminDocumentsLoading(true)
    setAdminDocumentsLoadError('')

    fetchDocuments(selectedDocumentInstitute)
      .then((data) => {
        if (active) setAdminDocuments(data)
      })
      .catch((requestError) => {
        if (active) setAdminDocumentsLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setAdminDocumentsLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab, selectedDocumentInstitute])

  useEffect(() => {
    const canLoadForAssignCourse =
      activeTab === 'assign-course' && Boolean(assignCourseInstitute && assignCourseRole)

    if (!isAdminAuthenticated() || (activeTab !== 'courses' && !canLoadForAssignCourse)) {
      if (activeTab === 'assign-course') {
        setCourses([])
        setCoursesLoading(false)
      }
      return
    }

    let active = true
    setCoursesLoading(true)
    setCoursesLoadError('')
    fetchCourses()
      .then((data) => {
        if (active) setCourses(data.courses || [])
      })
      .catch((requestError) => {
        if (active) setCoursesLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setCoursesLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab, assignCourseInstitute, assignCourseRole])

  useEffect(() => {
    if (
      activeTab !== 'assign-course' ||
      !isAdminAuthenticated() ||
      !assignCourseInstitute ||
      !assignCourseRole
    ) {
      setCourseAssignments([])
      setCourseAssignmentsError('')
      setCourseAssignmentsLoading(false)
      return
    }

    let active = true
    setCourseAssignmentsLoading(true)
    setCourseAssignmentsError('')

    fetchCourseAssignments()
      .then((data) => {
        if (active) setCourseAssignments(data)
      })
      .catch((requestError) => {
        if (active) setCourseAssignmentsError(requestError.message)
      })
      .finally(() => {
        if (active) setCourseAssignmentsLoading(false)
      })

    return () => {
      active = false
    }
  }, [activeTab, assignCourseInstitute, assignCourseRole])

  useEffect(() => {
    if (!selectedInitiative || !isAdminAuthenticated()) return

    let active = true
    setInitiativeLoading(true)
    setInitiativeLoadError('')
    setInitiativeData(null)

    fetchInitiative(selectedInitiative.slug)
      .then((data) => {
        if (active) setInitiativeData(data.initiative)
      })
      .catch((requestError) => {
        if (active) setInitiativeLoadError(requestError.message)
      })
      .finally(() => {
        if (active) setInitiativeLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedInitiative])

  if (!isAdminAuthenticated()) {
    return (
      <main className="admin-gate">
        <div className="admin-gate__card">
          <h1>Admin access required</h1>
          <p>Please log in with an admin account to open the dashboard.</p>
          <a className="admin-button" href="/admin/login">
            Go to Admin Login
          </a>
        </div>
      </main>
    )
  }

  const current = navItems.find((item) => item.id === activeTab) || {
    title: 'Dashboard',
    subtitle: 'Overview of website content and activity.',
  }
  function handleSessionChange(event) {
    const { name, value } = event.target
    setSessionForm((currentForm) => ({ ...currentForm, [name]: value }))
    setSessionError('')
    setSessionSuccess('')
  }

  function handleSessionBannerChange(event) {
    const file = event.target.files?.[0]
    setSessionError('')
    setSessionSuccess('')

    if (!file) {
      setSessionForm((currentForm) => ({ ...currentForm, banner: '' }))
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      setSessionForm((currentForm) => ({ ...currentForm, banner: String(reader.result || '') }))
    }
    reader.readAsDataURL(file)
  }

  function handleOpenSessionModal() {
    setSessionError('')
    setSessionSuccess('')
    setSessionModalOpen(true)
  }

  function handleCloseSessionModal() {
    if (sessionSaving) return
    setSessionModalOpen(false)
    setSessionError('')
  }

  async function handleSessionSubmit(event) {
    event.preventDefault()
    const values = Object.fromEntries(
      Object.entries(sessionForm).map(([key, value]) => [key, String(value).trim()]),
    )

    if (
      !values.title ||
      !values.banner ||
      !values.description ||
      !values.date ||
      !values.time ||
      !values.meetingLink
    ) {
      setSessionError('Fill in every session field.')
      setSessionSuccess('')
      return
    }

    try {
      const meetingUrl = new URL(values.meetingLink)
      if (meetingUrl.protocol !== 'http:' && meetingUrl.protocol !== 'https:') throw new Error()
    } catch {
      setSessionError('Enter a valid meeting link.')
      setSessionSuccess('')
      return
    }

    const payload = {
      title: values.title,
      banner: values.banner,
      description: values.description,
      date: values.date,
      time: values.time,
      meetingLink: values.meetingLink,
    }

    setSessionSaving(true)
    setSessionError('')
    setSessionSuccess('')
    try {
      const result = await createOnlineSession(payload)
      setOnlineSessions((current) => [result.session, ...current])
      setSessionForm({
        title: '',
        banner: '',
        description: '',
        date: '',
        time: '',
        meetingLink: '',
      })
      setSessionModalOpen(false)
      setSessionSuccess('Online session added.')
    } catch (submitError) {
      setSessionError(submitError.message || 'Could not add this online session.')
    } finally {
      setSessionSaving(false)
    }
  }

  async function handleSessionRemove(id) {
    setSessionError('')
    setSessionSuccess('')
    try {
      await deleteOnlineSession(id)
      setOnlineSessions((current) => current.filter((session) => session.id !== id))
      setSessionSuccess('Online session removed.')
    } catch (removeError) {
      setSessionError(removeError.message || 'Could not remove this online session.')
    }
  }

  function handleOpenAssignmentModal(session) {
    setAssignmentError('')
    setSessionSuccess('')
    setAssignmentSession(session)
    setAssignmentInstituteIds(
      [...new Set((session.assignments || []).map((assignment) => assignment.instituteId))].filter(
        Boolean,
      ),
    )
    setAssignmentRole(session.assignments?.[0]?.role || '')
  }

  function handleCloseAssignmentModal() {
    if (assignmentSaving) return
    setAssignmentSession(null)
    setAssignmentError('')
  }

  function handleAssignmentInstituteChange(event) {
    setAssignmentInstituteIds(
      [...event.target.selectedOptions].map((option) => option.value),
    )
    setAssignmentError('')
  }

  async function handleAssignmentSubmit(event) {
    event.preventDefault()
    if (!assignmentRole || !assignmentInstituteIds.length) {
      setAssignmentError('Select a target role and at least one institute.')
      return
    }

    setAssignmentSaving(true)
    setAssignmentError('')
    try {
      const result = await assignOnlineSession(
        assignmentSession.id,
        assignmentInstituteIds.map((instituteId) => ({
          instituteId,
          role: assignmentRole,
        })),
      )
      setOnlineSessions((current) =>
        current.map((session) => (session.id === result.session.id ? result.session : session)),
      )
      setAssignmentSession(null)
      setSessionSuccess('Online session assigned.')
    } catch (submitError) {
      setAssignmentError(submitError.message || 'Could not assign this online session.')
    } finally {
      setAssignmentSaving(false)
    }
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setPhoto(null)
      setPreview(editingMember?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setPhoto(null)
      setPreview(editingMember?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setPhoto(null)
      setPreview(editingMember?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result)
    reader.readAsDataURL(file)
    setPhoto(file)
  }

  function handleEditMember(member) {
    setError('')
    setSuccess('')
    setEditingMember(member)
    setPhoto(null)
    setPreview(member.imageUrl)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleCancelEdit() {
    setError('')
    setSuccess('')
    setEditingMember(null)
    setPhoto(null)
    setPreview('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleOpenProfile(member) {
    setError('')
    setSuccess('')
    setProfileMember(member)
    setProfileAbout(member.about || '')
  }

  function handleCloseProfile() {
    setProfileMember(null)
    setProfileAbout('')
  }

  async function handleProfileSubmit(event) {
    event.preventDefault()
    if (!profileMember) return

    setError('')
    setSuccess('')
    setProfileSaving(true)
    try {
      const result = await updateTeamMember(profileMember.id, {
        name: profileMember.name,
        designation: profileMember.designation,
        about: profileAbout,
      })
      setMembers((currentMembers) =>
        currentMembers.map((item) => (item.id === profileMember.id ? result.member : item)),
      )
      setSuccess(`Profile for ${profileMember.name} was updated.`)
      handleCloseProfile()
    } catch (submitError) {
      setError(submitError.message || 'Could not update this profile.')
    } finally {
      setProfileSaving(false)
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingMember?.id
    if (!photo && !editingId) {
      setError('Please choose a team member photo.')
      return
    }

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()
    const designation = String(data.get('designation') || '').trim()

    setSaving(true)
    try {
      const result = editingId
        ? await updateTeamMember(editingId, { photo, name, designation })
        : await addTeamMember({ photo, name, designation })

      setMembers((currentMembers) =>
        editingId
          ? currentMembers.map((item) => (item.id === editingId ? result.member : item))
          : [...currentMembers, result.member],
      )
      setEditingMember(null)
      setPhoto(null)
      setPreview('')
      setSuccess(`${name} was ${editingId ? 'updated' : 'added to the executive team'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'add'} this team member.`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(member) {
    setError('')
    setSuccess('')
    try {
      await deleteTeamMember(member.id)
      setMembers((currentMembers) => currentMembers.filter((item) => item.id !== member.id))
      if (editingMember?.id === member.id) handleCancelEdit()
      if (profileMember?.id === member.id) handleCloseProfile()
      setSuccess(`${member.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this team member.')
    }
  }

  function handleAwardPhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setAwardPhoto(null)
      setAwardPreview(editingAward?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setAwardPhoto(null)
      setAwardPreview(editingAward?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setAwardPhoto(null)
      setAwardPreview(editingAward?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setAwardPreview(reader.result)
    reader.readAsDataURL(file)
    setAwardPhoto(file)
  }

  function handleEditAward(award) {
    setError('')
    setSuccess('')
    setEditingAward(award)
    setAwardPhoto(null)
    setAwardPreview(award.imageUrl)
    if (awardFileInputRef.current) awardFileInputRef.current.value = ''
  }

  function handleCancelEditAward() {
    setError('')
    setSuccess('')
    setEditingAward(null)
    setAwardPhoto(null)
    setAwardPreview('')
    if (awardFileInputRef.current) awardFileInputRef.current.value = ''
  }

  async function handleAwardSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingAward?.id
    if (!awardPhoto && !editingId) {
      setError('Please choose an award image.')
      return
    }

    const data = new FormData(event.currentTarget)
    const title = String(data.get('title') || '').trim()

    setAwardSaving(true)
    try {
      const result = editingId
        ? await updateAward(editingId, { photo: awardPhoto, title })
        : await addAward({ photo: awardPhoto, title })

      setAwards((currentAwards) =>
        editingId
          ? currentAwards.map((item) => (item.id === editingId ? result.award : item))
          : [...currentAwards, result.award],
      )
      setEditingAward(null)
      setAwardPhoto(null)
      setAwardPreview('')
      setSuccess(`${title} was ${editingId ? 'updated' : 'added to awards and certificates'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'add'} this award.`)
    } finally {
      setAwardSaving(false)
    }
  }

  async function handleAwardDelete(award) {
    setError('')
    setSuccess('')
    try {
      await deleteAward(award.id)
      setAwards((currentAwards) => currentAwards.filter((item) => item.id !== award.id))
      if (editingAward?.id === award.id) handleCancelEditAward()
      setSuccess(`${award.title} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this award.')
    }
  }

  function handlePartnerPhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setPartnerPhoto(null)
      setPartnerPreview(editingPartner?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setPartnerPhoto(null)
      setPartnerPreview(editingPartner?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setPartnerPhoto(null)
      setPartnerPreview(editingPartner?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setPartnerPreview(reader.result)
    reader.readAsDataURL(file)
    setPartnerPhoto(file)
  }

  function handleEditPartner(partner) {
    setError('')
    setSuccess('')
    setEditingPartner(partner)
    setPartnerPhoto(null)
    setPartnerPreview(partner.imageUrl)
    if (partnerFileInputRef.current) partnerFileInputRef.current.value = ''
  }

  function handleCancelEditPartner() {
    setError('')
    setSuccess('')
    setEditingPartner(null)
    setPartnerPhoto(null)
    setPartnerPreview('')
    if (partnerFileInputRef.current) partnerFileInputRef.current.value = ''
  }

  async function handlePartnerSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingPartner?.id
    if (!partnerPhoto && !editingId) {
      setError('Please choose a company logo.')
      return
    }

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()

    setPartnerSaving(true)
    try {
      const result = editingId
        ? await updatePartner(editingId, { photo: partnerPhoto, name })
        : await addPartner({ photo: partnerPhoto, name })

      setPartners((currentPartners) =>
        editingId
          ? currentPartners.map((item) => (item.id === editingId ? result.partner : item))
          : [...currentPartners, result.partner],
      )
      setEditingPartner(null)
      setPartnerPhoto(null)
      setPartnerPreview('')
      setSuccess(`${name} was ${editingId ? 'updated' : 'added to technology ecosystem'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'add'} this partner.`)
    } finally {
      setPartnerSaving(false)
    }
  }

  async function handlePartnerDelete(partner) {
    setError('')
    setSuccess('')
    try {
      await deletePartner(partner.id)
      setPartners((currentPartners) => currentPartners.filter((item) => item.id !== partner.id))
      if (editingPartner?.id === partner.id) handleCancelEditPartner()
      setSuccess(`${partner.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this partner.')
    }
  }

  function handleCollaborationPhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setCollaborationPhoto(null)
      setCollaborationPreview(editingCollaboration?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setCollaborationPhoto(null)
      setCollaborationPreview(editingCollaboration?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setCollaborationPhoto(null)
      setCollaborationPreview(editingCollaboration?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setCollaborationPreview(reader.result)
    reader.readAsDataURL(file)
    setCollaborationPhoto(file)
  }

  function handleEditCollaboration(institute) {
    setError('')
    setSuccess('')
    setEditingCollaboration(institute)
    setCollaborationPhoto(null)
    setCollaborationPreview(institute.imageUrl)
    if (collaborationFileInputRef.current) collaborationFileInputRef.current.value = ''
  }

  function handleCancelEditCollaboration() {
    setError('')
    setSuccess('')
    setEditingCollaboration(null)
    setCollaborationPhoto(null)
    setCollaborationPreview('')
    if (collaborationFileInputRef.current) collaborationFileInputRef.current.value = ''
  }

  async function handleCollaborationSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingCollaboration?.id
    if (!collaborationPhoto && !editingId) {
      setError('Please choose an institute logo.')
      return
    }

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()

    setCollaborationSaving(true)
    try {
      const result = editingId
        ? await updateInstituteCollaboration(editingId, { photo: collaborationPhoto, name })
        : await addInstituteCollaboration({ photo: collaborationPhoto, name })

      setCollaborationInstitutes((currentInstitutes) =>
        editingId
          ? currentInstitutes.map((item) => (item.id === editingId ? result.institute : item))
          : [...currentInstitutes, result.institute],
      )
      setEditingCollaboration(null)
      setCollaborationPhoto(null)
      setCollaborationPreview('')
      setSuccess(`${name} was ${editingId ? 'updated' : 'added to institute collaboration'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'add'} this institute.`)
    } finally {
      setCollaborationSaving(false)
    }
  }

  async function handleCollaborationDelete(institute) {
    setError('')
    setSuccess('')
    try {
      await deleteInstituteCollaboration(institute.id)
      setCollaborationInstitutes((currentInstitutes) =>
        currentInstitutes.filter((item) => item.id !== institute.id),
      )
      if (editingCollaboration?.id === institute.id) handleCancelEditCollaboration()
      setSuccess(`${institute.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this institute.')
    }
  }

  function handleNewsPhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setNewsPhoto(null)
      setNewsPreview(editingNews?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setNewsPhoto(null)
      setNewsPreview(editingNews?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setNewsPhoto(null)
      setNewsPreview(editingNews?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setNewsPreview(reader.result)
    reader.readAsDataURL(file)
    setNewsPhoto(file)
  }

  function handleEditNews(item) {
    setError('')
    setSuccess('')
    setEditingNews(item)
    setNewsPhoto(null)
    setNewsPreview(item.imageUrl)
    if (newsFileInputRef.current) newsFileInputRef.current.value = ''
  }

  function handleCancelEditNews() {
    setError('')
    setSuccess('')
    setEditingNews(null)
    setNewsPhoto(null)
    setNewsPreview('')
    if (newsFormRef.current) newsFormRef.current.reset()
    if (newsFileInputRef.current) newsFileInputRef.current.value = ''
  }

  async function handleNewsSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingNews?.id
    if (!newsPhoto && !editingNews?.imageUrl) {
      setError('Please choose a news image.')
      return
    }

    const data = new FormData(event.currentTarget)
    const values = {
      photo: newsPhoto,
      title: String(data.get('title') || '').trim(),
      summary: String(data.get('summary') || '').trim(),
      content: String(data.get('content') || '').trim(),
    }

    setNewsSaving(true)
    try {
      const result = editingId
        ? await updateNews(editingId, values)
        : await addNews(values)

      setNewsItems((currentItems) =>
        editingId
          ? currentItems.map((item) => (item.id === editingId ? result.news : item))
          : [result.news, ...currentItems],
      )
      setEditingNews(null)
      setNewsPhoto(null)
      setNewsPreview('')
      if (newsFormRef.current) newsFormRef.current.reset()
      if (newsFileInputRef.current) newsFileInputRef.current.value = ''
      setSuccess(`${values.title} was ${editingId ? 'updated' : 'published'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'publish'} this news item.`)
    } finally {
      setNewsSaving(false)
    }
  }

  async function handleNewsDelete(item) {
    setError('')
    setSuccess('')
    try {
      await deleteNews(item.id)
      setNewsItems((currentItems) => currentItems.filter((newsItem) => newsItem.id !== item.id))
      if (editingNews?.id === item.id) handleCancelEditNews()
      setSuccess(`${item.title} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this news item.')
    }
  }

  function handleUniversityPhotoChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setUniversityPhoto(null)
      setUniversityPreview(editingUniversity?.imageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setUniversityPhoto(null)
      setUniversityPreview(editingUniversity?.imageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setUniversityPhoto(null)
      setUniversityPreview(editingUniversity?.imageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setUniversityPreview(reader.result)
    reader.readAsDataURL(file)
    setUniversityPhoto(file)
  }

  function handleEditUniversity(university) {
    setError('')
    setSuccess('')
    setEditingUniversity(university)
    setUniversityPhoto(null)
    setUniversityPreview(university.imageUrl)
    if (universityFileInputRef.current) universityFileInputRef.current.value = ''
  }

  function handleCancelEditUniversity() {
    setError('')
    setSuccess('')
    setEditingUniversity(null)
    setUniversityPhoto(null)
    setUniversityPreview('')
    if (universityFormRef.current) universityFormRef.current.reset()
    if (universityFileInputRef.current) universityFileInputRef.current.value = ''
  }

  async function handleUniversitySubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    const editingId = editingUniversity?.id
    if (!universityPhoto && !editingUniversity?.imageUrl) {
      setError('Please choose a university logo.')
      return
    }

    const data = new FormData(event.currentTarget)
    const name = String(data.get('name') || '').trim()

    setUniversitySaving(true)
    try {
      const result = editingId
        ? await updateUniversity(editingId, { photo: universityPhoto, name })
        : await addUniversity({ photo: universityPhoto, name })

      setUniversities((currentUniversities) =>
        editingId
          ? currentUniversities.map((item) => (item.id === editingId ? result.university : item))
          : [...currentUniversities, result.university],
      )
      setEditingUniversity(null)
      setUniversityPhoto(null)
      setUniversityPreview('')
      if (universityFormRef.current) universityFormRef.current.reset()
      if (universityFileInputRef.current) universityFileInputRef.current.value = ''
      setSuccess(`${name} was ${editingId ? 'updated' : 'added to university partners'}.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editingId ? 'update' : 'add'} this university partner.`)
    } finally {
      setUniversitySaving(false)
    }
  }

  async function handleUniversityDelete(university) {
    setError('')
    setSuccess('')
    try {
      await deleteUniversity(university.id)
      setUniversities((currentUniversities) =>
        currentUniversities.filter((item) => item.id !== university.id),
      )
      if (editingUniversity?.id === university.id) handleCancelEditUniversity()
      setSuccess(`${university.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this university partner.')
    }
  }

  function generateInstituteId() {
    const usedIds = new Set(
      [
        ...instituteProfiles.map((profile) => profile.instituteId),
        ...institutes.map((institute) => institute.instituteId),
      ].filter(Boolean),
    )
    let next = 202600000001
    while (next <= 202699999999) {
      const candidate = String(next).padStart(12, '0')
      if (!usedIds.has(candidate)) return candidate
      next += 1
    }
    return ''
  }

  function openInstituteModal(profile = null) {
    setEditingInstituteProfile(profile)
    setInstituteId(profile?.accountInstituteId || profile?.instituteId || generateInstituteId())
    setInstituteLogo(null)
    setInstituteLogoPreview(profile?.logoUrl || '')
    setInstituteError('')
    setInstituteSuccess('')
    setInstituteLogoDeleting(false)
    if (instituteLogoInputRef.current) instituteLogoInputRef.current.value = ''
    setInstituteModalOpen(true)
  }

  function closeInstituteModal() {
    setInstituteModalOpen(false)
    setEditingInstituteProfile(null)
    setInstituteId('')
    setInstituteLogo(null)
    setInstituteLogoPreview('')
    setInstituteError('')
    setInstituteLogoDeleting(false)
    if (instituteLogoInputRef.current) instituteLogoInputRef.current.value = ''
  }

  function handleInstituteLogoChange(event) {
    const file = event.target.files?.[0]
    setInstituteError('')

    const fallbackLogo = editingInstituteProfile?.logoUrl || ''
    if (!file) {
      setInstituteLogo(null)
      setInstituteLogoPreview(fallbackLogo)
      return
    }

    if (!file.type.startsWith('image/')) {
      setInstituteError('Please choose an image file.')
      event.target.value = ''
      setInstituteLogo(null)
      setInstituteLogoPreview(fallbackLogo)
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setInstituteError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setInstituteLogo(null)
      setInstituteLogoPreview(fallbackLogo)
      return
    }

    const reader = new FileReader()
    reader.onload = () => setInstituteLogoPreview(reader.result)
    reader.readAsDataURL(file)
    setInstituteLogo(file)
  }

  function handleRemoveInstituteLogo() {
    setInstituteLogo(null)
    setInstituteLogoPreview(editingInstituteProfile?.logoUrl || '')
    setInstituteError('')
    if (instituteLogoInputRef.current) instituteLogoInputRef.current.value = ''
  }

  async function handleDeleteInstituteLogo() {
    const profileId = editingInstituteProfile?.id
    if (!profileId) return

    setInstituteError('')
    setInstituteLogoDeleting(true)
    try {
      const updatedProfile = await deleteInstituteProfileLogo(profileId)
      setEditingInstituteProfile(updatedProfile)
      setInstituteProfiles((currentProfiles) =>
        currentProfiles.map((item) => (item.id === profileId ? updatedProfile : item)),
      )
      setInstituteLogo(null)
      setInstituteLogoPreview('')
      if (instituteLogoInputRef.current) instituteLogoInputRef.current.value = ''
      setInstituteSuccess('Institute logo deleted successfully.')
    } catch (deleteError) {
      setInstituteError(deleteError.message || 'Could not delete the institute logo.')
    } finally {
      setInstituteLogoDeleting(false)
    }
  }

  async function handleInstituteProfileSubmit(event) {
    event.preventDefault()
    setInstituteError('')

    const data = new FormData(event.currentTarget)
    const values = {
      logo: instituteLogo,
      instituteId,
      accountInstituteId: editingInstituteProfile?.accountInstituteId || '',
      accountEmail: editingInstituteProfile?.accountEmail || '',
      instituteName: String(data.get('instituteName') || '').trim(),
      instituteType: String(data.get('instituteType') || '').trim(),
      instituteCode: String(data.get('instituteCode') || '').trim(),
      establishedYear: String(data.get('establishedYear') || '').trim(),
      affiliatedUniversityBoard: String(data.get('affiliatedUniversityBoard') || '').trim(),
      location: String(data.get('location') || '').trim(),
      departments: String(data.get('departments') || '').trim(),
      coursesOffered: String(data.get('coursesOffered') || '').trim(),
    }

    if (!values.instituteName) {
      setInstituteError('Institute name is required.')
      return
    }

    const editingId = editingInstituteProfile?.id
    setInstituteSaving(true)
    try {
      const result = editingId
        ? await updateInstituteProfile(editingId, values)
        : await addInstituteProfile(values)

      setInstituteProfiles((currentProfiles) =>
        editingId
          ? currentProfiles.map((item) => (item.id === editingId ? result : item))
          : [...currentProfiles, result],
      )
      setInstituteSuccess(`${values.instituteName} was ${editingId ? 'updated' : 'created'} successfully.`)
      closeInstituteModal()
    } catch (submitError) {
      setInstituteError(submitError.message || 'Could not save the institute profile.')
    } finally {
      setInstituteSaving(false)
    }
  }

  async function handleInstituteProfileDelete(profile) {
    setInstituteSuccess('')
    setInstituteError('')
    setInstituteDeletingId(profile.id)

    try {
      await deleteInstituteProfile(profile.id)
      setInstituteProfiles((currentProfiles) =>
        currentProfiles.filter((item) => item.id !== profile.id),
      )
      setInstituteSuccess(`${profile.instituteName} was removed.`)
    } catch (deleteError) {
      setInstituteError(deleteError.message || 'Could not remove this institute profile.')
    } finally {
      setInstituteDeletingId('')
    }
  }

  function getCourseAssignment(courseId) {
    return courseAssignments.find(
      (assignment) =>
        assignment.courseId === courseId &&
        assignment.instituteId === assignCourseInstitute &&
        assignment.role === assignCourseRole,
    )
  }

  function getAssignmentDate(course, key) {
    const editedDate = assignCourseDates[course.id]?.[key]
    if (editedDate) return editedDate
    const assignment = getCourseAssignment(course.id)
    return assignment?.[key] || course[key] || ''
  }

  function updateAssignmentDate(courseId, key, value) {
    setAssignCourseDates((current) => ({
      ...current,
      [courseId]: { ...(current[courseId] || {}), [key]: value },
    }))
  }

  async function handleAssignCourse(course) {
    setAssignCourseMessage('')
    setCourseAssignmentsError('')

    const institute = institutes.find(
      (item) => (item.instituteId || item.id) === assignCourseInstitute,
    )
    if (!institute) {
      setCourseAssignmentsError('Please select an institute.')
      return
    }
    if (!assignCourseRole) {
      setCourseAssignmentsError('Please select a role.')
      return
    }

    const startDate = getAssignmentDate(course, 'startDate')
    const endDate = getAssignmentDate(course, 'endDate')
    if (!startDate || !endDate) {
      setCourseAssignmentsError('Start date and end date are required.')
      return
    }
    if (startDate > endDate) {
      setCourseAssignmentsError('Start date cannot be after end date.')
      return
    }

    setAssignCourseSavingId(course.id)
    try {
      const result = await assignCourse({
        courseId: course.id,
        instituteId: assignCourseInstitute,
        instituteName: institute.instituteName || '',
        role: assignCourseRole,
        startDate,
        endDate,
      })
      const saved = result.assignment
      setCourseAssignments((current) => [
        saved,
        ...current.filter(
          (assignment) =>
            !(
              assignment.courseId === saved.courseId &&
              assignment.instituteId === saved.instituteId &&
              assignment.role === saved.role
            ),
        ),
      ])
      setAssignCourseDates((current) => ({
        ...current,
        [course.id]: { startDate, endDate },
      }))
      setAssignCourseMessage(
        `${course.title || 'Course'} assigned to ${assignCourseRole} of ${saved.instituteName}.`,
      )
    } catch (submitError) {
      setCourseAssignmentsError(submitError.message || 'Could not assign this course.')
    } finally {
      setAssignCourseSavingId('')
    }
  }

  async function handleRemoveCourseAssignment(assignment) {
    if (!assignment?.id) return
    setAssignCourseMessage('')
    setCourseAssignmentsError('')
    setAssignCourseSavingId(assignment.courseId)

    try {
      await deleteCourseAssignment(assignment.id)
      setCourseAssignments((current) => current.filter((item) => item.id !== assignment.id))
      setAssignCourseMessage(`${assignment.courseTitle || 'Course'} assignment was removed.`)
    } catch (removeError) {
      setCourseAssignmentsError(removeError.message || 'Could not remove this assignment.')
    } finally {
      setAssignCourseSavingId('')
    }
  }

  async function handleAddInstitute(event) {
    event.preventDefault()
    setNewInstituteError('')
    setNewInstituteSuccess('')

    const instituteName = newInstituteName.trim()
    if (!instituteName) {
      setNewInstituteError('Institute name is required.')
      return
    }

    const duplicate = institutes.some(
      (item) => item.instituteName?.trim().toLowerCase() === instituteName.toLowerCase(),
    )
    if (duplicate) {
      setNewInstituteError('This institute is already added.')
      return
    }

    setNewInstituteSaving(true)
    try {
      const institute = await addInstitute(instituteName)
      setInstitutes((currentInstitutes) => [...currentInstitutes, institute])
      setNewInstituteName('')
      setNewInstituteSuccess(`${instituteName} was added to the registration dropdown.`)
    } catch (submitError) {
      setNewInstituteError(submitError.message || 'Could not add this institute.')
    } finally {
      setNewInstituteSaving(false)
    }
  }

  function handleStartEditInstituteName(profile) {
    setNewInstituteError('')
    setNewInstituteSuccess('')
    setEditingInstituteNameId(profile.id)
    setEditingInstituteNameValue(profile.instituteName || '')
  }

  function handleCancelEditInstituteName() {
    setEditingInstituteNameId('')
    setEditingInstituteNameValue('')
  }

  async function handleSaveInstituteName(profile) {
    const instituteName = editingInstituteNameValue.trim()
    setNewInstituteError('')
    setNewInstituteSuccess('')

    if (!instituteName) {
      setNewInstituteError('Institute name is required.')
      return
    }

    const duplicate = institutes.some(
      (item) =>
        item.id !== profile.id &&
        item.instituteName?.trim().toLowerCase() === instituteName.toLowerCase(),
    )
    if (duplicate) {
      setNewInstituteError('This institute is already added.')
      return
    }

    setEditingInstituteNameSaving(true)
    try {
      const result = await updateInstitute(profile.id, instituteName)
      setInstitutes((currentInstitutes) =>
        currentInstitutes.map((item) => (item.id === profile.id ? result : item)),
      )
      setEditingInstituteNameId('')
      setEditingInstituteNameValue('')
      setNewInstituteSuccess(`${instituteName} was updated.`)
    } catch (saveError) {
      setNewInstituteError(saveError.message || 'Could not update this institute.')
    } finally {
      setEditingInstituteNameSaving(false)
    }
  }

  async function handleDeleteInstituteName(profile) {
    setNewInstituteError('')
    setNewInstituteSuccess('')
    setNewInstituteDeletingId(profile.id)

    try {
      await deleteInstitute(profile.id)
      setInstitutes((currentInstitutes) =>
        currentInstitutes.filter((item) => item.id !== profile.id),
      )
      setNewInstituteSuccess(`${profile.instituteName} was removed.`)
    } catch (deleteError) {
      setNewInstituteError(deleteError.message || 'Could not remove this institute.')
    } finally {
      setNewInstituteDeletingId('')
    }
  }

  function handleOpenInitiative(initiative) {
    setSelectedInitiative(initiative)
    setFrameworkPhoto(null)
    setFrameworkPreview('')
    setEditingProgramId(null)
    setEditingProgramName('')
    setNewProgramName('')
    setError('')
    setSuccess('')
  }

  function handleBackToInitiatives() {
    setSelectedInitiative(null)
    setInitiativeData(null)
    setFrameworkPhoto(null)
    setFrameworkPreview('')
    setEditingProgramId(null)
    setEditingProgramName('')
    setNewProgramName('')
    setError('')
    setSuccess('')
  }

  function handleFrameworkChange(event) {
    const file = event.target.files?.[0]
    setError('')
    setSuccess('')

    if (!file) {
      setFrameworkPhoto(null)
      setFrameworkPreview(initiativeData?.frameworkImageUrl || '')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please choose an image file.')
      event.target.value = ''
      setFrameworkPhoto(null)
      setFrameworkPreview(initiativeData?.frameworkImageUrl || '')
      return
    }

    if (file.size > 8 * 1024 * 1024) {
      setError('Please choose an image smaller than 8 MB.')
      event.target.value = ''
      setFrameworkPhoto(null)
      setFrameworkPreview(initiativeData?.frameworkImageUrl || '')
      return
    }

    const reader = new FileReader()
    reader.onload = () => setFrameworkPreview(reader.result)
    reader.readAsDataURL(file)
    setFrameworkPhoto(file)
  }

  async function handleFrameworkSubmit(event) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!selectedInitiative || !frameworkPhoto) {
      setError('Please choose a framework image.')
      return
    }

    setFrameworkSaving(true)
    try {
      const result = await uploadInitiativeFramework(selectedInitiative.slug, frameworkPhoto)
      setInitiativeData(result.initiative)
      frameworkFormRef.current?.reset()
      if (frameworkFileInputRef.current) frameworkFileInputRef.current.value = ''
      setFrameworkPhoto(null)
      setFrameworkPreview(result.initiative?.frameworkImageUrl || '')
      setSuccess('Framework image saved.')
    } catch (submitError) {
      setError(submitError.message || 'Could not save this framework image.')
    } finally {
      setFrameworkSaving(false)
    }
  }

  async function handleFrameworkRemove() {
    if (!selectedInitiative) return
    setError('')
    setSuccess('')
    try {
      await deleteInitiativeFramework(selectedInitiative.slug)
      setInitiativeData((current) => (current ? { ...current, frameworkImageUrl: '' } : current))
      setFrameworkPhoto(null)
      setFrameworkPreview('')
      setSuccess('Framework image removed.')
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove the framework image.')
    }
  }

  function handleStartEditProgram(program) {
    setError('')
    setSuccess('')
    setEditingProgramId(program.id)
    setEditingProgramName(program.name)
  }

  function handleCancelEditProgram() {
    setEditingProgramId(null)
    setEditingProgramName('')
  }

  async function handleSaveProgram(program) {
    if (!selectedInitiative) return
    setError('')
    setSuccess('')

    const name = editingProgramName.trim()
    if (!name) {
      setError('Please enter a program name.')
      return
    }

    setProgramSaving(true)
    try {
      const result = await updateInitiativeProgram(selectedInitiative.slug, program.id, name)
      setInitiativeData((current) =>
        current
          ? {
              ...current,
              programs: (current.programs || []).map((item) =>
                item.id === program.id ? result.program : item,
              ),
            }
          : current,
      )
      setEditingProgramId(null)
      setEditingProgramName('')
      setSuccess(`${name} was updated.`)
    } catch (saveError) {
      setError(saveError.message || 'Could not update this program.')
    } finally {
      setProgramSaving(false)
    }
  }

  async function handleAddProgramFromRow() {
    if (!selectedInitiative) return
    setError('')
    setSuccess('')

    const name = newProgramName.trim()
    if (!name) {
      setError('Please enter a program name.')
      return
    }

    setProgramSaving(true)
    try {
      const result = await addInitiativeProgram(selectedInitiative.slug, name)
      setInitiativeData((current) =>
        current ? { ...current, programs: [...(current.programs || []), result.program] } : current,
      )
      setNewProgramName('')
      setSuccess(`${name} was added to the program list.`)
    } catch (submitError) {
      setError(submitError.message || 'Could not add this program.')
    } finally {
      setProgramSaving(false)
    }
  }

  async function handleProgramDelete(program) {
    if (!selectedInitiative) return
    setError('')
    setSuccess('')
    try {
      await deleteInitiativeProgram(selectedInitiative.slug, program.id)
      setInitiativeData((current) =>
        current
          ? { ...current, programs: (current.programs || []).filter((item) => item.id !== program.id) }
          : current,
      )
      if (editingProgramId === program.id) handleCancelEditProgram()
      setSuccess(`${program.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this program.')
    }
  }

  async function handleCreateCourse(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const banner = formData.get('banner')
    const values = {
      title: String(formData.get('title') || '').trim(),
      description: String(formData.get('description') || '').trim(),
      domain: String(formData.get('domain') || '').trim(),
      targetRole: String(formData.get('targetRole') || '').trim(),
      chapters: Number(String(formData.get('chapters') || '').trim()),
      time: String(formData.get('time') || '').trim(),
      startDate: String(formData.get('startDate') || '').trim(),
      endDate: String(formData.get('endDate') || '').trim(),
    }
    const missing = getMissingCourseFields({ ...values, banner }, { requireBanner: !editingCourse })

    if (missing.length) {
      setCourseError(`Missing or invalid: ${missing.join(', ')}.`)
      return
    }

    setCourseSaving(true)
    setCourseError('')
    setCourseSuccess('')

    try {
      if (editingCourse) {
        const data = await updateCourse(editingCourse.id, {
          ...values,
          banner: isSelectedFile(banner) ? banner : null,
        })
        setCourses((currentCourses) =>
          currentCourses.map((item) => (item.id === editingCourse.id ? data.course : item)),
        )
        setCourseSuccess(`${data.course.title} was updated.`)
        setEditingCourse(null)
        setCourseModalOpen(false)
        return
      }

      setCourseDraft({ ...values, banner, chapters: values.chapters })
      setChapterCount(values.chapters)
      setChapterContentBlocks(Array.from({ length: values.chapters }, () => []))
      setChapterSections(Array.from({ length: values.chapters }, () => []))
      setChapterQuizzes(Array.from({ length: values.chapters }, () => ({ questions: [] })))
      setNewChapterDrafts(
        Array.from({ length: values.chapters }, () => ({ title: '', time: '', description: '' })),
      )
      setActiveChapter(1)
      setCourseStep('chapters')
      setCourseModalOpen(false)
    } catch (courseSubmitError) {
      setCourseError(courseSubmitError.message || `Could not ${editingCourse ? 'update' : 'start'} this course.`)
    } finally {
      setCourseSaving(false)
    }
  }

  async function handleSaveCourse() {
    if (!courseDraft) return

    const missing = getMissingCourseFields(courseDraft, { requireBanner: true })
    if (missing.length) {
      setCourseError(`Missing or invalid: ${missing.join(', ')}.`)
      return
    }

    setCourseSaving(true)
    setCourseError('')

    try {
      const chapterDetails = chapterContentBlocks.map((blocks, index) => ({
        title: newChapterDrafts[index]?.title || '',
        time: newChapterDrafts[index]?.time || '',
        description: newChapterDrafts[index]?.description || '',
        blocks,
        sections: chapterSections[index] || [],
        quiz: chapterQuizzes[index] || { questions: [] },
      }))
      const data = await addCourse({ ...courseDraft, chapterDetails })
      setCourses((currentCourses) => [data.course, ...currentCourses])
      setCourseSuccess(`${data.course.title} was created.`)
      setCourseModalOpen(false)
      setCourseStep('details')
      setCourseDraft(null)
      setChapterContentBlocks([])
      setChapterSections([])
      setChapterQuizzes([])
      setNewChapterDrafts([])
    } catch (createError) {
      setCourseError(createError.message || 'Could not create this course.')
    } finally {
      setCourseSaving(false)
    }
  }

  function handleEditCourse(course) {
    setCourseError('')
    setCourseSuccess('')
    setCourseDraft(null)
    setCourseStep('details')
    setEditingCourse(course)
    setCourseModalOpen(true)
  }

  function handleCloseCourseModal() {
    setCourseError('')
    setCourseSuccess('')
    setEditingCourse(null)
    setCourseModalOpen(false)
    setNewChapterDrafts([])
  }

  async function handleApprovalDecision(registration, decision) {
    setApprovalBusyId(registration.id)
    setApprovalSuccess('')
    setRegistrationsLoadError('')

    try {
      const data =
        decision === 'approve'
          ? await approveRegistration(registration.id)
          : await rejectRegistration(registration.id)
      setRegistrations((currentRegistrations) =>
        currentRegistrations.map((item) => (item.id === registration.id ? data.approval : item)),
      )
      setApprovalSuccess(
        `${registration.name || registration.email} was ${decision === 'approve' ? 'approved' : 'rejected'}.`,
      )
    } catch (requestError) {
      setRegistrationsLoadError(requestError.message || 'Could not update this registration.')
    } finally {
      setApprovalBusyId('')
    }
  }

  async function refreshUsers() {
    const data = await fetchAdminUsers({
      search: userSearch.trim(),
      role: userRoleFilter === 'all' ? '' : userRoleFilter,
      status: userStatusFilter === 'all' ? '' : userStatusFilter,
      page: 1,
      limit: USERS_PAGE_SIZE,
    })
    setUsers(data.users)
    setUsersHasMore(Boolean(data.pagination?.hasMore))
    setUsersPage(1)
  }

  async function handleLoadMoreUsers() {
    if (usersLoadingMore || !usersHasMore) return
    setUsersLoadingMore(true)
    setUsersLoadError('')

    try {
      const nextPage = usersPage + 1
      const data = await fetchAdminUsers({
        search: userSearch.trim(),
        role: userRoleFilter === 'all' ? '' : userRoleFilter,
        status: userStatusFilter === 'all' ? '' : userStatusFilter,
        page: nextPage,
        limit: USERS_PAGE_SIZE,
      })
      setUsers((current) => [...current, ...data.users])
      setUsersHasMore(Boolean(data.pagination?.hasMore))
      setUsersPage(nextPage)
    } catch (requestError) {
      setUsersLoadError(requestError.message || 'Could not load more users.')
    } finally {
      setUsersLoadingMore(false)
    }
  }

  async function handleLoadMoreSupportTickets() {
    if (supportTicketsLoadingMore || !supportTicketsHasMore) return
    setSupportTicketsLoadingMore(true)
    setSupportTicketsError('')

    try {
      const nextPage = supportTicketsPage + 1
      const data = await fetchSupportTickets({ page: nextPage, limit: TICKETS_PAGE_SIZE })
      setSupportTickets((current) => {
        const seen = new Set(current.map((ticket) => ticket._id || ticket.ticketId))
        return [...current, ...data.tickets.filter((ticket) => !seen.has(ticket._id || ticket.ticketId))]
      })
      setSupportTicketsHasMore(Boolean(data.pagination?.hasMore))
      setSupportTicketsPage(nextPage)
    } catch (requestError) {
      setSupportTicketsError(requestError.message || 'Could not load more support tickets.')
    } finally {
      setSupportTicketsLoadingMore(false)
    }
  }

  async function handleLoadMoreNotifications() {
    if (adminNotificationsLoadingMore || !adminNotificationsHasMore) return
    setAdminNotificationsLoadingMore(true)
    setAdminNotificationsError('')

    try {
      const nextPage = adminNotificationsPage + 1
      const data = await fetchAdminNotifications({
        page: nextPage,
        limit: NOTIFICATIONS_PAGE_SIZE,
      })
      setAdminNotifications((current) => {
        const seen = new Set(current.map((item) => item._id))
        return [...current, ...data.notifications.filter((item) => !seen.has(item._id))]
      })
      setAdminNotificationsHasMore(Boolean(data.pagination?.hasMore))
      setAdminNotificationsPage(nextPage)
    } catch (requestError) {
      setAdminNotificationsError(requestError.message || 'Could not load more notifications.')
    } finally {
      setAdminNotificationsLoadingMore(false)
    }
  }

  async function handleUserActiveToggle(user) {
    const busyKey = `${user.source}:${user.id}`
    setUserBusyId(busyKey)
    setUserSuccess('')
    setUsersLoadError('')

    try {
      await setAdminUserActive(user.source, user.id, !user.active)
      await refreshUsers()
      setUserSuccess(`${user.name || user.email} was ${user.active ? 'deactivated' : 'activated'}.`)
    } catch (requestError) {
      setUsersLoadError(requestError.message || 'Could not update this user.')
    } finally {
      setUserBusyId('')
    }
  }

  async function handleDeleteUser(user) {
    if (!window.confirm(`Delete ${user.name || user.email}? This cannot be undone.`)) return

    const busyKey = `${user.source}:${user.id}`
    setUserBusyId(busyKey)
    setUserSuccess('')
    setUsersLoadError('')

    try {
      await deleteAdminUser(user.source, user.id)
      await refreshUsers()
      setUserSuccess(`${user.name || user.email} was deleted.`)
    } catch (requestError) {
      setUsersLoadError(requestError.message || 'Could not delete this user.')
    } finally {
      setUserBusyId('')
    }
  }

  async function handleDeleteCourse(course) {
    setCourseError('')
    setCourseSuccess('')
    setCourseDeletingId(course.id)

    try {
      await deleteCourse(course.id)
      setCourses((currentCourses) => currentCourses.filter((item) => item.id !== course.id))
      setSavedChapterDetails((currentDetails) => {
        const nextDetails = { ...currentDetails }
        delete nextDetails[course.id]
        return nextDetails
      })
      if (editingCourse?.id === course.id) setEditingCourse(null)
      if (editingChaptersCourse?.id === course.id) handleCancelChapters()
      setCourseSuccess(`${course.title} was removed.`)
    } catch (deleteError) {
      setCourseError(deleteError.message || 'Could not remove this course.')
    } finally {
      setCourseDeletingId(null)
    }
  }

  async function handleEditChapters(course) {
    setCourseError('')
    setCourseSuccess('')
    let detailCourse = null
    try {
      const data = await fetchCourse(course.id)
      detailCourse = data?.course || null
    } catch (requestError) {
      setCourseError(requestError?.message || 'Could not load chapter content for this course.')
      return
    }
    const saved = savedChapterDetails[course.id] || []
    const loadedChapters = Array.isArray(detailCourse?.chapterDetails)
      ? detailCourse.chapterDetails
      : []
    const stored = loadedChapters.length
      ? loadedChapters
      : Array.isArray(course.chapterDetails) && course.chapterDetails.length
        ? course.chapterDetails
        : saved
    setChapterDrafts(
      Array.from({ length: Number(course.chapters) || 0 }, (_, index) => ({
        title: stored[index]?.title || '',
        time: stored[index]?.time || '',
        description: stored[index]?.description || '',
        blocks: Array.isArray(stored[index]?.blocks) ? stored[index].blocks : [],
        sections: ensureUniqueSectionIds(stored[index]?.sections),
        quiz: stored[index]?.quiz || { questions: [] },
      })),
    )
    setActiveChapter(1)
    setEditingChaptersCourse(course)
  }

  function handleChapterDraftChange(field, value) {
    setChapterDrafts((currentChapters) =>
      currentChapters.map((chapter, index) => (
        index === activeChapter - 1 ? { ...chapter, [field]: value } : chapter
      )),
    )
  }

  function handleNewChapterDraftChange(field, value) {
    setNewChapterDrafts((currentChapters) =>
      currentChapters.map((chapter, index) => (
        index === activeChapter - 1 ? { ...chapter, [field]: value } : chapter
      )),
    )
  }

  function handleChapterBlocksChange(nextBlocks) {
    setChapterDrafts((currentChapters) =>
      currentChapters.map((chapter, index) => (
        index === activeChapter - 1 ? { ...chapter, blocks: nextBlocks } : chapter
      )),
    )
  }

  function handleCourseChapterBlocksChange(nextBlocks) {
    setChapterContentBlocks((currentBlocks) =>
      currentBlocks.map((blocks, index) => (index === activeChapter - 1 ? nextBlocks : blocks)),
    )
  }

  function handleChapterSectionsChange(nextSections) {
    setChapterDrafts((currentChapters) =>
      currentChapters.map((chapter, index) => (
        index === activeChapter - 1 ? { ...chapter, sections: nextSections } : chapter
      )),
    )
  }

  function handleCourseChapterSectionsChange(nextSections) {
    setChapterSections((currentSections) =>
      currentSections.map((sections, index) => (index === activeChapter - 1 ? nextSections : sections)),
    )
  }

  function handleAddChapterSection() {
    setChapterDrafts((currentChapters) =>
      currentChapters.map((chapter, index) => (
        index === activeChapter - 1
          ? { ...chapter, sections: [...(chapter.sections || []), createSection()] }
          : chapter
      )),
    )
  }

  function handleAddCourseChapterSection() {
    setChapterSections((currentSections) =>
      currentSections.map((sections, index) => (
        index === activeChapter - 1 ? [...sections, createSection()] : sections
      )),
    )
  }

  async function handleSaveChapters() {
    if (!editingChaptersCourse) return

    setCourseSaving(true)
    setCourseError('')

    try {
      const data = await updateCourse(editingChaptersCourse.id, {
        title: editingChaptersCourse.title,
        description: editingChaptersCourse.description,
        domain: editingChaptersCourse.domain,
        targetRole: editingChaptersCourse.targetRole,
        chapters: editingChaptersCourse.chapters,
        time: editingChaptersCourse.time,
        startDate: editingChaptersCourse.startDate,
        endDate: editingChaptersCourse.endDate,
        chapterDetails: chapterDrafts,
      })

      const updatedDetails = data.course.chapterDetails || chapterDrafts
      setCourses((currentCourses) =>
        currentCourses.map((course) => (
          course.id === editingChaptersCourse.id ? { ...course, ...data.course } : course
        )),
      )
      setSavedChapterDetails((currentDetails) => ({
        ...currentDetails,
        [editingChaptersCourse.id]: updatedDetails,
      }))
      setCourseSuccess(`Chapter details for ${editingChaptersCourse.title} were saved.`)
      setEditingChaptersCourse(null)
    } catch (saveError) {
      setCourseError(saveError.message || 'Could not save these chapter details.')
    } finally {
      setCourseSaving(false)
    }
  }

  function handleCancelChapters() {
    setCourseError('')
    setEditingChaptersCourse(null)
    setChapterDrafts([])
  }

  async function handleDocumentAction(event, record, view) {
    event.preventDefault()
    const recordId = String(record?.id || record?._id || '')
    setOpeningDocumentId(recordId)
    try {
      await openDocumentFile(record, { view, admin: true })
    } catch (actionError) {
      window.alert(actionError?.message || 'Document could not be opened.')
    } finally {
      setOpeningDocumentId(null)
    }
  }

  async function handleDeleteDocument(document) {
    const documentId = String(document?.id || document?._id || '')
    if (!documentId) return
    if (!window.confirm('Delete this document from all storage?')) return
    setDeletingDocumentId(documentId)
    try {
      await deleteDocument(documentId)
      setAdminDocuments((current) =>
        current.filter((item) => String(item?.id || item?._id || '') !== documentId),
      )
    } catch (deleteError) {
      window.alert(deleteError?.message || 'Document could not be deleted.')
    } finally {
      setDeletingDocumentId(null)
    }
  }

  async function handleLogout() {
    if (loggingOut) return
    setLoggingOut(true)
    try {
      await logoutAdmin()
    } catch {}
    clearAdminToken()
    window.location.replace('/admin/login')
  }

  const approvedInstituteAccounts = registrations.filter(
    (item) =>
      normalizeRole(item.role) === 'Institutions and Educators' && item.status === 'approved',
  )
  const selectedInstituteAccount = approvedInstituteAccounts.find(
    (account) => (account.instituteId || account.id) === selectedDocumentInstitute,
  )
  const selectedInstituteLabel =
    selectedInstituteAccount?.instituteName ||
    selectedInstituteAccount?.name ||
    selectedInstituteAccount?.email ||
    'Selected institute'

  function findInstituteProfileForAccount(account) {
    const accountName = String(account.instituteName || '').trim().toLowerCase()
    return (
      (account.instituteId &&
        instituteProfiles.find(
          (profile) => profile.accountInstituteId === account.instituteId,
        )) ||
      (account.email && instituteProfiles.find((profile) => profile.accountEmail === account.email)) ||
      (accountName &&
        instituteProfiles.find(
          (profile) =>
            String(profile.instituteName || '').trim().toLowerCase() === accountName,
        )) ||
      null
    )
  }

  function openInstituteProfileForAccount(account) {
    openInstituteModal({
      accountInstituteId: account.instituteId || '',
      accountEmail: account.email || '',
      instituteName: account.instituteName || '',
    })
  }

  function handleOpenDocumentModal() {
    if (!selectedDocumentInstitute) return
    setDocumentTitle('')
    setDocumentFile(null)
    setDocumentFileName('')
    setDocumentError('')
    setDocumentModalOpen(true)
  }

  function handleCloseDocumentModal() {
    setDocumentModalOpen(false)
    setDocumentError('')
  }

  function handleDocumentFileChange(event) {
    const file = event.target.files?.[0] || null
    setDocumentFile(file)
    setDocumentFileName(file?.name || '')
    setDocumentError('')
  }

  async function handleDocumentSubmit(event) {
    event.preventDefault()
    if (!selectedDocumentInstitute || !documentTitle.trim() || !documentFile) {
      setDocumentError('Please enter a document title and select a file.')
      return
    }
    if (
      documentFile.type !== 'application/pdf' &&
      !String(documentFile.name || '').toLowerCase().endsWith('.pdf')
    ) {
      setDocumentError('Please select a PDF file.')
      return
    }

    setDocumentError('')
    setDocumentSaving(true)
    try {
      const createdDocument = await uploadDocument({
        instituteId: selectedDocumentInstitute,
        instituteName: selectedInstituteLabel,
        title: documentTitle.trim(),
        file: documentFile,
      })
      if (createdDocument) {
        setAdminDocuments((currentDocuments) => [createdDocument, ...currentDocuments])
      }
      handleCloseDocumentModal()
    } catch (requestError) {
      setDocumentError(requestError.message || 'Could not upload the document.')
    } finally {
      setDocumentSaving(false)
    }
  }

  // Courses are no longer tied to a single role, so every course can be
  // assigned to students and faculty alike.
  const assignCourseCourses = assignCourseRole
    ? courses.filter((course) => course.programType !== 'faculty-program')
    : []

  const dashboardLoading =
    loading ||
    awardsLoading ||
    partnersLoading ||
    universitiesLoading ||
    registrationsLoading ||
    (activeTab === 'users' && usersLoading) ||
    (activeTab === 'institute-profile' && instituteProfilesLoading) ||
    (['add-institutes', 'assign-course', 'online-sessions'].includes(activeTab) && institutesLoading) ||
    (activeTab === 'online-sessions' && onlineSessionsLoading) ||
    (activeTab === 'documents' && Boolean(selectedDocumentInstitute) && adminDocumentsLoading) ||
    (activeTab === 'courses' && coursesLoading) ||
    (activeTab === 'assign-course' &&
      Boolean(assignCourseInstitute && assignCourseRole) &&
      (coursesLoading || courseAssignmentsLoading))

  return (
    <div className="admin-shell">
      {toast && (
        <div
          className={`admin-toast admin-toast--${toast.type}`}
          role="status"
          style={{
            position: 'fixed',
            top: '1rem',
            right: '1rem',
            zIndex: 9999,
            padding: '0.75rem 1rem',
            borderRadius: '0.5rem',
            background: toast.type === 'success' ? '#16a34a' : '#dc2626',
            color: '#fff',
            boxShadow: '0 10px 25px rgba(0,0,0,0.15)',
          }}
        >
          {toast.message}
        </div>
      )}
      {sidebarOpen && (
        <button
          className="admin-overlay"
          type="button"
          aria-label="Close sidebar"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`admin-sidebar${sidebarOpen ? ' admin-sidebar--open' : ''}`}>
        <a className="admin-sidebar__brand" href="/admin/website" aria-label="ProAzure Academy dashboard">
          <img className="admin-sidebar__brand-logo" src={proazureLogo} alt="ProAzure Academy" />
        </a>

        <nav className="admin-sidebar__nav" aria-label="Admin navigation">
          <span className="admin-sidebar__label">Menu</span>
          {navItems.map(({ id, label, Icon }) => (
            <button
              className={`admin-nav-item${activeTab === id ? ' admin-nav-item--active' : ''}`}
              key={id}
              type="button"
              onClick={() => {
                if (id !== activeTab) {
                  if (id === 'users') setUsersLoading(true)
                  if (id === 'institute-profile') setInstituteProfilesLoading(true)
                  if (['add-institutes', 'assign-course', 'online-sessions'].includes(id)) {
                    setInstitutesLoading(true)
                  }
                  if (id === 'online-sessions') setOnlineSessionsLoading(true)
                  if (id === 'courses') setCoursesLoading(true)
                  if (id === 'assign-course') {
                    setCoursesLoading(true)
                    setCourseAssignmentsLoading(true)
                  }
                }
                setActiveTab(id)
                setTabInUrl(id, 'dashboard')
                window.localStorage.setItem(ADMIN_TAB_KEY, id)
                setSidebarOpen(false)
                setError('')
                setSuccess('')
              }}
            >
              <Icon />
              {label}
            </button>
          ))}
        </nav>

              </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <div className="admin-topbar__heading">
            <button
              className="admin-menu-toggle"
              type="button"
              aria-label="Toggle sidebar"
              aria-expanded={sidebarOpen}
              onClick={() => setSidebarOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
            <div>
              <h1>{current.title}</h1>
              <p>{current.subtitle}</p>
            </div>
          </div>
          <div className="admin-topbar__actions">
            <span className="admin-topbar__user">Administrator</span>
            <button className="admin-topbar__logout" type="button" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? <span className="auth-submit__spinner" aria-hidden="true" /> : 'Logout'}
            </button>
          </div>
        </header>

        <main className="admin-content">
          {dashboardLoading && <DashboardPageLoader />}
          {activeTab === 'dashboard' && (
            <section className="admin-panel">
              <div className="admin-overview">
                <div className="admin-overview__hero">
                  <span>Admin Console</span>
                  <h2>Welcome Admin</h2>
                  <p>
                    Manage the content visitors see on the ProAzure Academy website.
                    Use the sidebar to update the Executive Team, Awards &amp; Certificates,
                    Technology Ecosystem, News &amp; Press Releases and University Partner.
                  </p>
                </div>
                <div className="admin-overview__stats">
                  <div className="admin-stat">
                    <span>Pending Role Approvals</span>
                    <strong>{registrations.filter((item) => item.status === 'pending').length}</strong>
                  </div>
                  <div className="admin-stat">
                    <span>Executive Team Members</span>
                    <strong>{members.length}</strong>
                  </div>
                  <div className="admin-stat">
                    <span>Awards &amp; Certificates</span>
                    <strong>{awards.length}</strong>
                  </div>
                  <div className="admin-stat">
                    <span>Technology Ecosystem</span>
                    <strong>{partners.length}</strong>
                  </div>
                  <div className="admin-stat">
                    <span>News &amp; Press Releases</span>
                    <strong>{newsItems.length}</strong>
                  </div>
                  <div className="admin-stat">
                    <span>University Partner</span>
                    <strong>{universities.length}</strong>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'approvals' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Admin Approvals</h2>
                  <p>Review and approve Institution &amp; Educator registrations.</p>
                </div>
              </div>
              <div className="admin-card admin-list">
                {approvalSuccess && (
                  <p className="admin-message admin-message--success">{approvalSuccess}</p>
                )}
                {registrationsLoadError && (
                  <p className="admin-message admin-message--error">{registrationsLoadError}</p>
                )}
                {registrationsLoading ? (
                  <LoadingSpinner label="Loading registration requests..." compact />
                ) : (
                  <div className="admin-approvals-groups">
                    {approvalRoles.map((role) => {
                      const pendingRegistrations = registrations.filter(
                        (item) =>
                          normalizeRole(item.role) === role && item.status === 'pending',
                      )

                      return (
                        <div className="admin-approvals-section" key={role}>
                          <div className="admin-approvals-section__header">
                            <h3>{role}</h3>
                            <span>{pendingRegistrations.length} pending</span>
                          </div>
                          {pendingRegistrations.length ? (
                            <div className="admin-approval-list">
                              {pendingRegistrations.map((registration) => (
                                <article className="admin-approval-card" key={registration.id}>
                                  <div className="admin-approval-card__body">
                                    <h4>{registration.name || 'Unnamed registration'}</h4>
                                    <p>{registration.email}</p>
                                    <p className="admin-approval-card__meta">
                                      Submitted{' '}
                                      {registration.createdAt
                                        ? new Date(registration.createdAt).toLocaleString()
                                        : 'recently'}
                                    </p>
                                  </div>
                                  <div className="admin-row-actions">
                                    <button
                                      className="admin-edit"
                                      type="button"
                                      disabled={approvalBusyId === registration.id}
                                      onClick={() => handleApprovalDecision(registration, 'approve')}
                                    >
                                      {approvalBusyId === registration.id ? 'Updating...' : 'Approve'}
                                    </button>
                                    <button
                                      className="admin-delete"
                                      type="button"
                                      disabled={approvalBusyId === registration.id}
                                      onClick={() => handleApprovalDecision(registration, 'reject')}
                                    >
                                      Reject
                                    </button>
                                  </div>
                                </article>
                              ))}
                            </div>
                          ) : (
                            <p className="admin-empty">No pending registrations.</p>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'users' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Users</h2>
                  <p>View all Students, Faculty and Institutions &amp; Educators.</p>
                </div>
              </div>
              <div className="admin-card admin-list">
                <div className="admin-users-filters">
                  <input
                    type="search"
                    className="admin-inline-input"
                    value={userSearch}
                    onChange={(event) => setUserSearch(event.target.value)}
                    placeholder="Search by name, email or role"
                    aria-label="Search users"
                  />
                  <select
                    className="admin-inline-input"
                    value={userRoleFilter}
                    onChange={(event) => setUserRoleFilter(event.target.value)}
                    aria-label="Filter users by role"
                  >
                    <option value="all">All roles</option>
                    <option value="Student">Student</option>
                    <option value="Faculty">Faculty</option>
                    <option value="Institutions and Educators">Institutions and Educators</option>
                  </select>
                  <select
                    className="admin-inline-input"
                    value={userStatusFilter}
                    onChange={(event) => setUserStatusFilter(event.target.value)}
                    aria-label="Filter users by status"
                  >
                    <option value="all">All statuses</option>
                    <option value="active">Active</option>
                    <option value="deactivated">Deactivated</option>
                    <option value="pending">Pending</option>
                    <option value="rejected">Rejected</option>
                  </select>
                </div>

                {userSuccess && (
                  <p className="admin-message admin-message--success">{userSuccess}</p>
                )}
                {usersLoadError && (
                  <p className="admin-message admin-message--error">{usersLoadError}</p>
                )}

                {usersLoading ? (
                  <LoadingSpinner label="Loading users..." compact />
                ) : users.length ? (
                  <div className="admin-data-table admin-users-table">
                    <table>
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Role</th>
                          <th>Institute</th>
                          <th>Status</th>
                          <th>Joined</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {users.map((user) => {
                          const busyKey = `${user.source}:${user.id}`
                          const userState = user.active === false ? 'deactivated' : user.status || 'active'

                          return (
                            <tr key={busyKey}>
                              <td>
                                <strong>{user.name || 'Unnamed user'}</strong>
                                <span className="admin-users-table__email">
                                  {user.email || user.firebaseUid || 'No email'}
                                </span>
                              </td>
                              <td>{normalizeRole(user.role)}</td>
                              <td>
                                {user.instituteName || '—'}
                                {user.instituteId && (
                                  <span className="admin-users-table__email">ID {user.instituteId}</span>
                                )}
                              </td>
                              <td>
                                <span className={`admin-user-status admin-user-status--${userState}`}>
                                  {userState.charAt(0).toUpperCase() + userState.slice(1)}
                                </span>
                              </td>
                              <td>
                                {user.createdAt
                                  ? new Date(user.createdAt).toLocaleDateString()
                                  : '—'}
                              </td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit"
                                    type="button"
                                    disabled={userBusyId === busyKey}
                                    onClick={() => handleUserActiveToggle(user)}
                                  >
                                    {userBusyId === busyKey
                                      ? 'Updating...'
                                      : user.active === false
                                        ? 'Activate'
                                        : 'Deactivate'}
                                  </button>
                                  <button
                                    className="admin-delete"
                                    type="button"
                                    disabled={userBusyId === busyKey}
                                    onClick={() => handleDeleteUser(user)}
                                  >
                                    Delete
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="admin-empty">No users found.</p>
                )}
                {usersHasMore && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
                    <button
                      type="button"
                      className="admin-button admin-button--secondary"
                      disabled={usersLoadingMore}
                      onClick={handleLoadMoreUsers}
                    >
                      {usersLoadingMore ? 'Loading...' : 'Load more users'}
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'notifications' && (
            <section className="admin-section admin-notifications-page">
              <div className="admin-section__header">
                <h2>Notifications</h2>
                <p>Send dashboard notifications to students, faculty, institutes or everyone.</p>
              </div>

              <div className="admin-notifications-container">
              <form
                className="admin-form-grid"
                onSubmit={async (event) => {
                  event.preventDefault()
                  setNotificationSending(true)
                  setNotificationSuccess('')
                  setAdminNotificationsError('')
                  try {
                    const recipientType =
                      notificationForm.recipientType === 'institute-students'
                        ? 'institute-students'
                        : notificationForm.recipientType === 'institute-faculty'
                          ? 'institute-faculty'
                          : notificationForm.recipientType
                    const payload = {
                      title: notificationForm.title,
                      message: notificationForm.message,
                      category: notificationForm.category,
                      recipientType,
                      instituteId: notificationForm.instituteId || null,
                      actionLink: notificationForm.actionLink || null,
                    }
                    const result = await createAdminNotification(payload)
                    setAdminNotifications((current) => [result.notification, ...current])
                    setNotificationForm({
                      title: '',
                      message: '',
                      category: 'General',
                      recipientType: 'students',
                      instituteId: '',
                      instituteTarget: 'students',
                      actionLink: '',
                    })
                    setToast({ type: 'success', message: `Notification sent to ${result.recipientCount} recipient(s).` })
                  } catch (sendError) {
                    setToast({ type: 'error', message: sendError?.message || 'Could not send notification.' })
                  } finally {
                    setNotificationSending(false)
                  }
                }}
              >
                <div className="admin-form-grid__field">
                  <label>Title</label>
                  <input
                    value={notificationForm.title}
                    onChange={(event) => setNotificationForm((current) => ({ ...current, title: event.target.value }))}
                    required
                  />
                </div>
                <div className="admin-form-grid__field">
                  <label>Category</label>
                  <select
                    value={notificationForm.category}
                    onChange={(event) => setNotificationForm((current) => ({ ...current, category: event.target.value }))}
                  >
                    <option>Announcement</option>
                    <option>General</option>
                    <option>Course Update</option>
                    <option>Event</option>
                    <option>Important</option>
                    <option>Alert</option>
                  </select>
                </div>
                <div className="admin-form-grid__field">
                  <label>Recipients</label>
                  <select
                    value={notificationForm.recipientType}
                    onChange={(event) => setNotificationForm((current) => ({ ...current, recipientType: event.target.value }))}
                  >
                    <option value="students">All Students</option>
                    <option value="faculty">All Faculty</option>
                    <option value="institutes">All Institutes</option>
                    <option value="institute-students">Specific Institute Students</option>
                    <option value="institute-faculty">Specific Institute Faculty</option>
                    <option value="everyone">Everyone</option>
                  </select>
                </div>
                {(notificationForm.recipientType === 'institute-students' || notificationForm.recipientType === 'institute-faculty') && (
                  <div className="admin-form-grid__field">
                    <label>Institute</label>
                    <select
                      value={notificationForm.instituteId}
                      onChange={(event) => setNotificationForm((current) => ({ ...current, instituteId: event.target.value }))}
                      required
                    >
                      <option value="">Select institute</option>
                      {institutes.map((institute) => (
                        <option key={institute._id} value={institute._id}>
                          {institute.name || institute.instituteName || institute.email}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="admin-form-grid__field admin-form-grid__field--full">
                  <label>Message</label>
                  <textarea
                    value={notificationForm.message}
                    onChange={(event) => setNotificationForm((current) => ({ ...current, message: event.target.value }))}
                    required
                  />
                </div>
                <div className="admin-form-grid__field admin-form-grid__field--full">
                  <label>Action Link (optional)</label>
                  <input
                    type="url"
                    value={notificationForm.actionLink}
                    onChange={(event) => setNotificationForm((current) => ({ ...current, actionLink: event.target.value }))}
                  />
                </div>
                {adminNotificationsError && <p className="contact-form__error" role="alert">{adminNotificationsError}</p>}
                {notificationSuccess && <p className="help-ticket-success" role="status">{notificationSuccess}</p>}
                <button className="student-program-card__button" type="submit" disabled={notificationSending}>
                  {notificationSending ? 'Sending...' : 'Send Notification'}
                </button>
              </form>

              <h3>Notification History</h3>
              {adminNotificationsLoading ? (
                <p>Loading notifications...</p>
              ) : adminNotifications.length === 0 ? (
                <p className="admin-empty">No notifications sent yet.</p>
              ) : (
                <div className="admin-data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Category</th>
                        <th>Recipients</th>
                        <th>Recipient Type</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {adminNotifications.map((item) => (
                        <tr key={item._id}>
                          <td>{item.title}</td>
                          <td>{item.category}</td>
                          <td>{item.recipientCount}</td>
                          <td>{item.recipientType}</td>
                          <td>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}</td>
                          <td>
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm('Delete this notification for all recipients?')) return
                                try {
                                  await deleteAdminNotification(item._id)
                                  setAdminNotifications((current) => current.filter((entry) => entry._id !== item._id))
                                } catch (deleteError) {
                                  setToast({ type: 'error', message: deleteError?.message || 'Could not delete notification.' })
                                }
                              }}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                                </div>
              )}
              {adminNotificationsHasMore && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
                  <button
                    type="button"
                    className="admin-button admin-button--secondary"
                    disabled={adminNotificationsLoadingMore}
                    onClick={handleLoadMoreNotifications}
                  >
                    {adminNotificationsLoadingMore ? 'Loading...' : 'Load more notifications'}
                  </button>
                </div>
              )}
              </div>
            </section>
          )}


          {activeTab === 'support-tickets' && (
            <section className="admin-section admin-support-tickets-page">
              <div className="admin-section__header">
                <h2>Support Tickets</h2>
                <p>Manage support tickets submitted from all portals.</p>
              </div>
              <div className="admin-support-tickets-container">
              {supportTicketsLoading ? (
                <LoadingSpinner label="Loading support tickets..." compact />
              ) : supportTicketsError ? (
                <p className="contact-form__error" role="alert">{supportTicketsError}</p>
              ) : supportTickets.length === 0 ? (
                <p className="admin-empty">No support tickets yet.</p>
              ) : (
                <div className="admin-data-table">
                  <table>
                    <thead>
                      <tr>
                        <th>Ticket ID</th>
                        <th>User</th>
                        <th>Portal</th>
                        <th>Subject</th>
                        <th>Status</th>
                        <th>Submitted</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {supportTickets.map((ticket) => (
                        <tr key={ticket._id || ticket.ticketId}>
                          <td>{ticket.ticketId}</td>
                          <td>{ticket.userName} ({ticket.email})</td>
                          <td>{ticket.portalType}</td>
                          <td>{ticket.subject}</td>
                                                    <td>
                            <span
                              className={`support-ticket-status support-ticket-status--${String(ticket.status || 'open').toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {ticket.status}
                            </span>
                          </td>
                          <td>{ticket.createdAt ? new Date(ticket.createdAt).toLocaleString() : ''}</td>
                          <td>
                            <button
                              type="button"
                              className="admin-button" style={{ padding: '0.35rem 0.6rem', minHeight: 'auto', fontSize: '0.8rem' }}
                              onClick={() => {
                                setSupportStatusMessage('')
                                setSupportReplyMessage('')
                                setSelectedSupportTicket(ticket)
                                setSupportStatusDraft(ticket.status || 'Open')
                                setSupportReplyMessage('')
                              }}
                            >
                              Manage
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {supportTicketsHasMore && (
                <div style={{ display: 'flex', justifyContent: 'center', marginTop: '1rem' }}>
                  <button
                    type="button"
                    className="admin-button admin-button--secondary"
                    disabled={supportTicketsLoadingMore}
                    onClick={handleLoadMoreSupportTickets}
                  >
                    {supportTicketsLoadingMore ? 'Loading...' : 'Load more tickets'}
                  </button>
                </div>
              )}

                            {selectedSupportTicket && (
                <div className="support-ticket-manager">
                  <div className="support-ticket-manager__header">
                    <div>
                      <span className="support-ticket-manager__eyebrow">Ticket Details</span>
                      <h3>{selectedSupportTicket.ticketId}</h3>
                    </div>
                    <div className="support-ticket-manager__header-actions">
                      <span
                        className={`support-ticket-status support-ticket-status--${String(selectedSupportTicket.status || 'open').toLowerCase().replace(/\s+/g, '-')}`}
                      >
                        {selectedSupportTicket.status}
                      </span>
                      <button
                        type="button"
                        className="support-ticket-manager__close"
                        onClick={() => setSelectedSupportTicket(null)}
                      >
                        Close
                      </button>
                    </div>
                  </div>

                  <div className="support-ticket-manager__summary">
                    <div className="support-ticket-manager__person">
                      <span className="support-ticket-manager__label">User</span>
                      <strong>{selectedSupportTicket.userName}</strong>
                      <span className="support-ticket-manager__muted">{selectedSupportTicket.email}</span>
                    </div>
                    <dl className="support-ticket-manager__facts">
                      <div>
                        <dt>Portal</dt>
                        <dd>{selectedSupportTicket.portalType}</dd>
                      </div>
                      <div>
                        <dt>Category</dt>
                        <dd>{selectedSupportTicket.category}</dd>
                      </div>
                      <div>
                        <dt>Subject</dt>
                        <dd>{selectedSupportTicket.subject}</dd>
                      </div>
                      <div>
                        <dt>Submitted</dt>
                        <dd>
                          {selectedSupportTicket.createdAt
                            ? new Date(selectedSupportTicket.createdAt).toLocaleString()
                            : ''}
                        </dd>
                      </div>
                    </dl>
                    <div className="support-ticket-manager__request">
                      <span className="support-ticket-manager__label">Original request</span>
                      <p>{selectedSupportTicket.description}</p>
                    </div>
                  </div>

                  <div className="support-ticket-manager__layout">
                    <section className="support-ticket-panel">
                      <h4>Conversation History</h4>
                      <div className="support-ticket-thread">
                        <article className="support-ticket-message support-ticket-message--user">
                          <header>
                            <strong>User</strong>
                            <small>
                              {selectedSupportTicket.createdAt
                                ? new Date(selectedSupportTicket.createdAt).toLocaleString()
                                : ''}
                            </small>
                          </header>
                          <p>{selectedSupportTicket.description}</p>
                        </article>
                        {(selectedSupportTicket.replies || []).map((reply) => (
                          <article
                            key={reply._id || reply.createdAt}
                            className={`support-ticket-message support-ticket-message--${reply.sender === 'admin' ? 'admin' : 'user'}`}
                          >
                            <header>
                              <strong>
                                {reply.sender === 'admin' ? reply.senderName || 'Support Team' : 'User'}
                              </strong>
                              <small>
                                {reply.createdAt ? new Date(reply.createdAt).toLocaleString() : ''}
                              </small>
                            </header>
                            <p>{reply.message}</p>
                          </article>
                        ))}
                        {!(selectedSupportTicket.replies || []).length && (
                          <p className="support-ticket-thread__empty">No replies yet.</p>
                        )}
                      </div>

                      <div className="support-ticket-reply">
                        <label
                          className="support-ticket-panel__label"
                          htmlFor="support-ticket-reply-input"
                        >
                          Reply to Ticket
                        </label>
                        <textarea
                          id="support-ticket-reply-input"
                          value={supportReplyMessage}
                          onChange={(event) => setSupportReplyMessage(event.target.value)}
                          rows={4}
                          placeholder="Write your reply..."
                        />
                        <button
                          type="button"
                          className="admin-button"
                          disabled={supportReplying || !supportReplyMessage.trim()}
                          onClick={async () => {
                            setSupportReplying(true)
                            try {
                              const data = await replySupportTicket(
                                selectedSupportTicket._id || selectedSupportTicket.id,
                                supportReplyMessage.trim(),
                              )
                              const updated = data?.ticket || data
                              setSelectedSupportTicket(updated)
                              setSupportTickets((current) =>
                                current.map((item) =>
                                  (item._id || item.id) ===
                                  (selectedSupportTicket._id || selectedSupportTicket.id)
                                    ? { ...item, ...updated }
                                    : item,
                                ),
                              )
                              setSupportReplyMessage('')
                              setToast({ type: 'success', message: 'Reply sent successfully.' })
                            } catch (replyError) {
                              setToast({
                                type: 'error',
                                message: replyError?.message || 'Could not send reply.',
                              })
                            } finally {
                              setSupportReplying(false)
                            }
                          }}
                        >
                          {supportReplying ? 'Sending...' : 'Send Reply'}
                        </button>
                      </div>
                    </section>

                    <aside className="support-ticket-panel support-ticket-panel--status">
                      <h4>Update Status</h4>
                      <label
                        className="support-ticket-panel__label"
                        htmlFor="support-ticket-status-message"
                      >
                        Message to user (sent with the status email)
                      </label>
                      <textarea
                        id="support-ticket-status-message"
                        value={supportStatusMessage}
                        onChange={(event) => setSupportStatusMessage(event.target.value)}
                        rows={4}
                        placeholder="Explain the status change or share the next steps..."
                      />
                      <label
                        className="support-ticket-panel__label"
                        htmlFor="support-ticket-status-select"
                      >
                        Status
                      </label>
                      <select
                        id="support-ticket-status-select"
                        value={supportStatusDraft}
                        disabled={supportStatusUpdating}
                        onChange={(event) => setSupportStatusDraft(event.target.value)}
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                      <button
                        type="button"
                        className="admin-button"
                        disabled={supportStatusUpdating}
                        onClick={async () => {
                          setSupportStatusUpdating(true)
                          try {
                            const updated = await updateSupportTicketStatus(
                              selectedSupportTicket._id || selectedSupportTicket.id,
                              supportStatusDraft,
                              supportStatusMessage.trim(),
                            )
                            setSelectedSupportTicket((current) => ({ ...current, ...updated }))
                            setSupportStatusDraft(updated?.status || supportStatusDraft)
                            setSupportStatusMessage('')
                            setSupportTickets((current) =>
                              current.map((item) =>
                                (item._id || item.id) ===
                                (selectedSupportTicket._id || selectedSupportTicket.id)
                                  ? { ...item, ...updated }
                                  : item,
                              ),
                            )
                            setToast({ type: 'success', message: 'Ticket status updated.' })
                          } catch (updateError) {
                            setToast({
                              type: 'error',
                              message: updateError?.message || 'Could not update ticket status.',
                            })
                          } finally {
                            setSupportStatusUpdating(false)
                          }
                        }}
                      >
                        {supportStatusUpdating ? 'Sending...' : 'Send'}
                      </button>
                      <p className="support-ticket-panel__hint">
                        Click Send to update the status and email the user with your message.
                      </p>
                    </aside>
                  </div>
                </div>
              )}
              </div>
            </section>
          )}

          {activeTab === 'executive-team' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Executive Team</h2>
                  <p>Add, review and remove members shown on the website.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingMember?.id || 'new'}
                  className="admin-card admin-form admin-id-card"
                  ref={formRef}
                  onSubmit={handleSubmit}
                >
                  <h3>{editingMember ? 'Edit Team Member' : 'Add Team Member'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-member-photo">
                      {preview ? (
                        <img src={preview} alt="Selected member preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Photo</strong>
                          <small>{editingMember ? 'Keep current or choose new' : 'Click to upload a member photo'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-member-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={fileInputRef}
                      onChange={handlePhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-member-name">Full Name</label>
                    <input
                      id="admin-member-name"
                      name="name"
                      type="text"
                      placeholder="e.g. Dr. Anita Sharma"
                      defaultValue={editingMember?.name || ''}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-member-designation">Designation / Post / Role</label>
                    <input
                      id="admin-member-designation"
                      name="designation"
                      type="text"
                      placeholder="e.g. Executive Director"
                      defaultValue={editingMember?.designation || ''}
                      required
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingMember && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEdit}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={saving}>
                    {saving ? 'Saving...' : editingMember ? 'Update Member' : 'Add Member'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Current Members <span>{members.length}</span>
                  </h3>
                  {loading ? (
                    <LoadingSpinner label="Loading team members..." compact />
                  ) : loadError ? (
                    <p className="admin-message admin-message--error">{loadError}</p>
                  ) : members.length === 0 ? (
                    <p className="admin-empty">No team members yet. Add one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {members.map((member) => (
                        <article
                          className={`admin-member-row${editingMember?.id === member.id ? ' admin-member-row--editing' : ''}`}
                          key={member.id}
                        >
                          <img src={member.imageUrl} alt="" />
                          <div>
                            <h4>{member.name}</h4>
                            <p>{member.designation}</p>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit admin-profile"
                              type="button"
                              onClick={() => handleOpenProfile(member)}
                            >
                              Profile
                            </button>
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditMember(member)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleDelete(member)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'awards-certificates' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Awards &amp; Certificates</h2>
                  <p>Add, review and remove awards shown on the website.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingAward?.id || 'new'}
                  className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                  ref={awardFormRef}
                  onSubmit={handleAwardSubmit}
                >
                  <h3>{editingAward ? 'Edit Award' : 'Add Award'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-award-photo">
                      {awardPreview ? (
                        <img src={awardPreview} alt="Selected award preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Image</strong>
                          <small>{editingAward ? 'Keep current or choose new' : 'Click to upload an award image'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-award-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={awardFileInputRef}
                      onChange={handleAwardPhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-award-title">Title</label>
                    <input
                      id="admin-award-title"
                      name="title"
                      type="text"
                      placeholder="e.g. Best Training Institute 2025"
                      defaultValue={editingAward?.title || ''}
                      required
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingAward && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEditAward}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={awardSaving}>
                    {awardSaving ? 'Saving...' : editingAward ? 'Update Award' : 'Add Award'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Current Awards <span>{awards.length}</span>
                  </h3>
                  {awardsLoading ? (
                    <LoadingSpinner label="Loading awards..." compact />
                  ) : awardsLoadError ? (
                    <p className="admin-message admin-message--error">{awardsLoadError}</p>
                  ) : awards.length === 0 ? (
                    <p className="admin-empty">No awards yet. Add one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {awards.map((award) => (
                        <article
                          className={`admin-member-row admin-contain-row${editingAward?.id === award.id ? ' admin-member-row--editing' : ''}`}
                          key={award.id}
                        >
                          <img src={award.imageUrl} alt="" />
                          <div>
                            <h4>{award.title}</h4>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditAward(award)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleAwardDelete(award)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'news' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>News &amp; Press Releases</h2>
                  <p>Create news posts with an image and content for the website.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingNews?.id || 'new'}
                  className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                  ref={newsFormRef}
                  onSubmit={handleNewsSubmit}
                >
                  <h3>{editingNews ? 'Edit News' : 'Add News'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-news-photo">
                      {newsPreview ? (
                        <img src={newsPreview} alt="Selected image preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Image</strong>
                          <small>{editingNews ? 'Keep current or choose new' : 'Click to upload a news image'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-news-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={newsFileInputRef}
                      onChange={handleNewsPhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-news-title">News Title</label>
                    <input
                      id="admin-news-title"
                      name="title"
                      type="text"
                      placeholder="e.g. ProAzure Academy launches new program"
                      defaultValue={editingNews?.title || ''}
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-news-summary">Short Summary</label>
                    <textarea
                      id="admin-news-summary"
                      name="summary"
                      rows="3"
                      placeholder="A short summary shown on the news card"
                      defaultValue={editingNews?.summary || ''}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-news-content">Full Content</label>
                    <textarea
                      id="admin-news-content"
                      name="content"
                      rows="8"
                      placeholder="Add the full news content. Separate paragraphs with a blank line."
                      defaultValue={editingNews?.content || ''}
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingNews && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEditNews}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={newsSaving}>
                    {newsSaving ? 'Saving...' : editingNews ? 'Update News' : 'Publish News'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Published News <span>{newsItems.length}</span>
                  </h3>
                  {newsLoading ? (
                    <LoadingSpinner label="Loading news..." compact />
                  ) : newsLoadError ? (
                    <p className="admin-message admin-message--error">{newsLoadError}</p>
                  ) : newsItems.length === 0 ? (
                    <p className="admin-empty">No news yet. Publish one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {newsItems.map((item) => (
                        <article
                          className={`admin-member-row admin-contain-row${editingNews?.id === item.id ? ' admin-member-row--editing' : ''}`}
                          key={item.id}
                        >
                          <img src={item.imageUrl} alt="" />
                          <div>
                            <h4>{item.title}</h4>
                            {item.summary && <p>{item.summary}</p>}
                            <a href={`/about/news-and-press-releases/${item.slug}`} target="_blank" rel="noreferrer">
                              View page
                            </a>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditNews(item)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleNewsDelete(item)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'corporate-partners' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Technology Ecosystem</h2>
                  <p>Add, review and remove partner logos shown on the website.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingPartner?.id || 'new'}
                  className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                  ref={partnerFormRef}
                  onSubmit={handlePartnerSubmit}
                >
                  <h3>{editingPartner ? 'Edit Partner' : 'Add Partner'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-partner-photo">
                      {partnerPreview ? (
                        <img src={partnerPreview} alt="Selected logo preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Logo</strong>
                          <small>{editingPartner ? 'Keep current or choose new' : 'Click to upload a company logo'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-partner-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={partnerFileInputRef}
                      onChange={handlePartnerPhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-partner-name">Company Name</label>
                    <input
                      id="admin-partner-name"
                      name="name"
                      type="text"
                      placeholder="e.g. Acme Technologies"
                      defaultValue={editingPartner?.name || ''}
                      required
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingPartner && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEditPartner}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={partnerSaving}>
                    {partnerSaving ? 'Saving...' : editingPartner ? 'Update Partner' : 'Add Partner'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Current Partners <span>{partners.length}</span>
                  </h3>
                  {partnersLoading ? (
                    <LoadingSpinner label="Loading partners..." compact />
                  ) : partnersLoadError ? (
                    <p className="admin-message admin-message--error">{partnersLoadError}</p>
                  ) : partners.length === 0 ? (
                    <p className="admin-empty">No partners yet. Add one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {partners.map((partner) => (
                        <article
                          className={`admin-member-row admin-contain-row${editingPartner?.id === partner.id ? ' admin-member-row--editing' : ''}`}
                          key={partner.id}
                        >
                          <img src={partner.imageUrl} alt="" />
                          <div>
                            <h4>{partner.name}</h4>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditPartner(partner)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handlePartnerDelete(partner)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'placements' && <PlacementsTab />}

          {activeTab === 'nodal-universities' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>University Partner</h2>
                  <p>Add, review and remove university logos and names shown on the website.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingUniversity?.id || 'new'}
                  className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                  ref={universityFormRef}
                  onSubmit={handleUniversitySubmit}
                >
                  <h3>{editingUniversity ? 'Edit University' : 'Add University'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-university-photo">
                      {universityPreview ? (
                        <img src={universityPreview} alt="Selected logo preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Logo</strong>
                          <small>{editingUniversity ? 'Keep current or choose new' : 'Click to upload a university logo'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-university-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={universityFileInputRef}
                      onChange={handleUniversityPhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-university-name">University Name</label>
                    <input
                      id="admin-university-name"
                      name="name"
                      type="text"
                      placeholder="e.g. University of Delhi"
                      defaultValue={editingUniversity?.name || ''}
                      required
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingUniversity && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEditUniversity}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={universitySaving}>
                    {universitySaving ? 'Saving...' : editingUniversity ? 'Update University' : 'Add University'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Current University Partners <span>{universities.length}</span>
                  </h3>
                  {universitiesLoading ? (
                    <LoadingSpinner label="Loading university partners..." compact />
                  ) : universitiesLoadError ? (
                    <p className="admin-message admin-message--error">{universitiesLoadError}</p>
                  ) : universities.length === 0 ? (
                    <p className="admin-empty">No university partners yet. Add one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {universities.map((university) => (
                        <article
                          className={`admin-member-row admin-contain-row${editingUniversity?.id === university.id ? ' admin-member-row--editing' : ''}`}
                          key={university.id}
                        >
                          {university.imageUrl ? (
                            <img src={university.imageUrl} alt="" />
                          ) : (
                            <span className="admin-id-card__photo-empty">No logo</span>
                          )}
                          <div>
                            <h4>{university.name}</h4>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditUniversity(university)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleUniversityDelete(university)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'institute-collaboration' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Institute Collaboration</h2>
                  <p>Add, review and remove institute logos shown in the Institute Collaboration marquee.</p>
                </div>
              </div>

              <div className="admin-team-layout">
                <form
                  key={editingCollaboration?.id || 'new'}
                  className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                  ref={collaborationFormRef}
                  onSubmit={handleCollaborationSubmit}
                >
                  <h3>{editingCollaboration ? 'Edit Institute' : 'Add Institute'}</h3>
                  <div className="admin-field">
                    <label className="admin-id-card__photo" htmlFor="admin-collaboration-photo">
                      {collaborationPreview ? (
                        <img src={collaborationPreview} alt="Selected logo preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Logo</strong>
                          <small>{editingCollaboration ? 'Keep current or choose new' : 'Click to upload an institute logo'}</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="admin-collaboration-photo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={collaborationFileInputRef}
                      onChange={handleCollaborationPhotoChange}
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-collaboration-name">Institute Name</label>
                    <input
                      id="admin-collaboration-name"
                      name="name"
                      type="text"
                      placeholder="e.g. Delhi Technical Institute"
                      defaultValue={editingCollaboration?.name || ''}
                      required
                    />
                  </div>
                  {error && <p className="admin-message admin-message--error">{error}</p>}
                  {success && <p className="admin-message admin-message--success">{success}</p>}
                  {editingCollaboration && (
                    <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEditCollaboration}>
                      Cancel Edit
                    </button>
                  )}
                  <button className="admin-button admin-id-card__submit" type="submit" disabled={collaborationSaving}>
                    {collaborationSaving ? 'Saving...' : editingCollaboration ? 'Update Institute' : 'Add Institute'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Current Institute Partners <span>{collaborationInstitutes.length}</span>
                  </h3>
                  {collaborationInstitutesLoading ? (
                    <LoadingSpinner label="Loading institute partners..." compact />
                  ) : collaborationInstitutesLoadError ? (
                    <p className="admin-message admin-message--error">{collaborationInstitutesLoadError}</p>
                  ) : collaborationInstitutes.length === 0 ? (
                    <p className="admin-empty">No institute partners yet. Add one using the form.</p>
                  ) : (
                    <div className="admin-member-list">
                      {collaborationInstitutes.map((institute) => (
                        <article
                          className={`admin-member-row admin-contain-row${editingCollaboration?.id === institute.id ? ' admin-member-row--editing' : ''}`}
                          key={institute.id}
                        >
                          {institute.imageUrl ? (
                            <img src={institute.imageUrl} alt="" />
                          ) : (
                            <span className="admin-id-card__photo-empty">No logo</span>
                          )}
                          <div>
                            <h4>{institute.name}</h4>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-edit"
                              type="button"
                              onClick={() => handleEditCollaboration(institute)}
                            >
                              Edit
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleCollaborationDelete(institute)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'institute-profile' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Institute Profiles</h2>
                  <p>Create and manage profiles for approved institute accounts.</p>
                </div>
              </div>

              <div className="admin-card admin-list institute-profiles-card">
                {instituteSuccess && (
                  <p className="admin-message admin-message--success">{instituteSuccess}</p>
                )}
                {instituteError && (
                  <p className="admin-message admin-message--error">{instituteError}</p>
                )}

                {registrationsLoading || instituteProfilesLoading ? (
                  <LoadingSpinner label="Loading institute accounts..." compact />
                ) : registrationsLoadError || instituteProfilesLoadError ? (
                  <p className="admin-message admin-message--error">
                    {registrationsLoadError || instituteProfilesLoadError}
                  </p>
                ) : approvedInstituteAccounts.length === 0 ? (
                  <p className="admin-empty">
                    No approved institute accounts are available yet.
                  </p>
                ) : (
                  <div className="institute-profiles-table">
                    <table>
                      <colgroup>
                        <col className="institute-profiles-table__col-institute" />
                        <col className="institute-profiles-table__col-email" />
                        <col className="institute-profiles-table__col-registered" />
                        <col className="institute-profiles-table__col-profile" />
                        <col className="institute-profiles-table__col-actions" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th scope="col">Institute</th>
                          <th scope="col">Email</th>
                          <th scope="col">Registered</th>
                          <th scope="col">Profile</th>
                          <th scope="col">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {approvedInstituteAccounts.map((account) => {
                          const profile = findInstituteProfileForAccount(account)
                          return (
                            <tr key={account.id}>
                              <td>
                                <strong title={account.instituteName || account.name || ''}>
                                  {account.instituteName || account.name || 'Unnamed institute'}
                                </strong>
                                <span
                                  className="institute-profiles-table__meta"
                                  title={account.instituteId || ''}
                                >
                                  {account.instituteId
                                    ? `ID ${account.instituteId}`
                                    : 'Institute ID not provided'}
                                </span>
                              </td>
                              <td className="institute-profiles-table__email" title={account.email || ''}>
                                {account.email || '—'}
                              </td>
                              <td className="institute-profiles-table__date">
                                {account.createdAt
                                  ? new Date(account.createdAt).toLocaleDateString()
                                  : '—'}
                              </td>
                              <td>
                                <span
                                  className={`institute-profiles-table__status ${
                                    profile
                                      ? 'institute-profiles-table__status--created'
                                      : 'institute-profiles-table__status--pending'
                                  }`}
                                >
                                  {profile ? 'Created' : 'Not created'}
                                </span>
                              </td>
                              <td>
                                <div className="institute-profiles-table__actions">
                                  {profile ? (
                                    <>
                                      <button
                                        className="institute-profiles-table__button institute-profiles-table__button--edit"
                                        type="button"
                                        onClick={() => openInstituteModal(profile)}
                                      >
                                        Edit Profile
                                      </button>
                                      <button
                                        className="institute-profiles-table__button institute-profiles-table__button--delete"
                                        type="button"
                                        onClick={() => handleInstituteProfileDelete(profile)}
                                        disabled={instituteDeletingId === profile.id}
                                      >
                                        {instituteDeletingId === profile.id
                                          ? 'Deleting...'
                                          : 'Delete Profile'}
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      className="institute-profiles-table__button institute-profiles-table__button--edit"
                                      type="button"
                                      onClick={() => openInstituteProfileForAccount(account)}
                                    >
                                      Create Profile
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'add-institutes' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Add Institutes</h2>
                  <p>Add institute names that appear in the registration dropdown.</p>
                </div>
              </div>

              {newInstituteSuccess && (
                <p className="admin-message admin-message--success">{newInstituteSuccess}</p>
              )}
              {newInstituteError && (
                <p className="admin-message admin-message--error">{newInstituteError}</p>
              )}

              <div className="admin-team-layout">
                <form className="admin-card admin-form" onSubmit={handleAddInstitute}>
                  <h3>Add Institute</h3>
                  <div className="admin-field">
                    <label htmlFor="new-institute-name">Institute Name</label>
                    <input
                      id="new-institute-name"
                      name="instituteName"
                      type="text"
                      value={newInstituteName}
                      onChange={(event) => setNewInstituteName(event.target.value)}
                      placeholder="Enter institute name"
                      required
                    />
                  </div>
                  <button className="admin-button" type="submit" disabled={newInstituteSaving}>
                    {newInstituteSaving ? 'Adding...' : '+ Add Institute'}
                  </button>
                </form>

                <div className="admin-card admin-list">
                  <h3>
                    Institutes <span>{institutes.length}</span>
                  </h3>
                  {institutesLoading ? (
                    <LoadingSpinner label="Loading institutes..." compact />
                  ) : institutesLoadError ? (
                    <p className="admin-message admin-message--error">
                      {institutesLoadError}
                    </p>
                  ) : institutes.length === 0 ? (
                    <p className="admin-empty">No institutes added yet.</p>
                  ) : (
                    <div className="admin-data-table">
                      <table className="add-institutes-table">
                        <thead>
                          <tr>
                            <th>Institute Name</th>
                            <th>Institute ID</th>
                            <th>Added</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {institutes.map((profile) => (
                            <tr key={profile.id}>
                              <td>
                                {editingInstituteNameId === profile.id ? (
                                  <div className="add-institutes-table__edit">
                                    <input
                                      className="admin-inline-input"
                                      type="text"
                                      value={editingInstituteNameValue}
                                      onChange={(event) =>
                                        setEditingInstituteNameValue(event.target.value)
                                      }
                                      onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                          handleSaveInstituteName(profile)
                                        } else if (event.key === 'Escape') {
                                          handleCancelEditInstituteName()
                                        }
                                      }}
                                    />
                                    <div className="admin-row-actions">
                                      <button
                                        className="admin-edit"
                                        type="button"
                                        onClick={() => handleSaveInstituteName(profile)}
                                        disabled={editingInstituteNameSaving}
                                      >
                                        {editingInstituteNameSaving ? 'Saving...' : 'Save'}
                                      </button>
                                      <button
                                        className="admin-inline-cancel"
                                        type="button"
                                        onClick={handleCancelEditInstituteName}
                                        disabled={editingInstituteNameSaving}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  profile.instituteName
                                )}
                              </td>
                              <td>{profile.instituteId || '—'}</td>
                              <td>
                                {profile.createdAt
                                  ? new Date(profile.createdAt).toLocaleDateString()
                                  : '—'}
                              </td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit"
                                    type="button"
                                    onClick={() => handleStartEditInstituteName(profile)}
                                    disabled={editingInstituteNameId === profile.id}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    className="admin-delete"
                                    type="button"
                                    onClick={() => handleDeleteInstituteName(profile)}
                                    disabled={
                                      newInstituteDeletingId === profile.id ||
                                      editingInstituteNameId === profile.id
                                    }
                                  >
                                    {newInstituteDeletingId === profile.id ? 'Removing...' : 'Remove'}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'assign-course' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Assign Course</h2>
                  <p>Assign courses to students or faculty of a selected institute.</p>
                </div>
              </div>

              {assignCourseMessage && (
                <p className="admin-message admin-message--success">{assignCourseMessage}</p>
              )}
              {courseAssignmentsError && (
                <p className="admin-message admin-message--error">{courseAssignmentsError}</p>
              )}

              <div className="admin-card assign-course-filters">
                <label className="admin-field">
                  <span>Select Institute</span>
                  <select
                    value={assignCourseInstitute}
                    onChange={(event) => {
                      setAssignCourseInstitute(event.target.value)
                      setAssignCourseMessage('')
                      setCourseAssignmentsError('')
                    }}
                    disabled={institutesLoading}
                  >
                    <option value="" disabled>
                      {institutesLoading ? 'Loading institutes...' : 'Select an institute'}
                    </option>
                    {institutes.map((institute) => (
                      <option
                        key={institute.id}
                        value={institute.instituteId || institute.id}
                      >
                        {institute.instituteName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-field">
                  <span>Select Role</span>
                  <select
                    value={assignCourseRole}
                    onChange={(event) => {
                      setAssignCourseRole(event.target.value)
                      setAssignCourseMessage('')
                      setCourseAssignmentsError('')
                    }}
                  >
                    <option value="" disabled>
                      Select a role
                    </option>
                    <option value="Student">Student</option>
                    <option value="Faculty">Faculty</option>
                  </select>
                </label>
              </div>

              {coursesLoading || courseAssignmentsLoading ? (
                <LoadingSpinner label="Loading courses..." compact />
              ) : !assignCourseInstitute || !assignCourseRole ? (
                <p className="admin-empty">Select an institute and role to load courses.</p>
              ) : assignCourseCourses.length === 0 ? (
                <p className="admin-empty">No courses available for {assignCourseRole}.</p>
              ) : (
                <div className="admin-card admin-list">
                  <h3>
                    Courses <span>{assignCourseCourses.length}</span>
                  </h3>
                  <div className="admin-data-table assign-course-table">
                    <table>
                      <thead>
                        <tr>
                          <th>Course</th>
                          <th>Start Date</th>
                          <th>End Date</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {assignCourseCourses.map((course) => {
                          const assignment = getCourseAssignment(course.id)
                          const saving = assignCourseSavingId === course.id

                          return (
                            <tr key={course.id}>
                              <td>
                                <strong>{course.title || 'Untitled course'}</strong>
                                <span className="admin-users-table__email">
                                  {normalizeRole(course.targetRole) || 'All roles'}
                                </span>
                              </td>
                              <td>
                                <input
                                  className="admin-inline-input"
                                  type="date"
                                  value={getAssignmentDate(course, 'startDate')}
                                  disabled={!assignCourseInstitute || !assignCourseRole}
                                  onChange={(event) =>
                                    updateAssignmentDate(
                                      course.id,
                                      'startDate',
                                      event.target.value,
                                    )
                                  }
                                />
                              </td>
                              <td>
                                <input
                                  className="admin-inline-input"
                                  type="date"
                                  value={getAssignmentDate(course, 'endDate')}
                                  disabled={!assignCourseInstitute || !assignCourseRole}
                                  onChange={(event) =>
                                    updateAssignmentDate(course.id, 'endDate', event.target.value)
                                  }
                                />
                              </td>
                              <td>
                                {assignment ? (
                                  <span className="admin-user-status admin-user-status--pending">
                                    Assigned
                                  </span>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td>
                                <div className="admin-row-actions">
                                  <button
                                    className="admin-edit"
                                    type="button"
                                    disabled={saving || !assignCourseInstitute || !assignCourseRole}
                                    onClick={() => handleAssignCourse(course)}
                                  >
                                    {saving
                                      ? 'Saving...'
                                      : assignment
                                        ? 'Update Assignment'
                                        : 'Assign'}
                                  </button>
                                  {assignment && (
                                    <button
                                      className="admin-delete"
                                      type="button"
                                      disabled={saving}
                                      onClick={() => handleRemoveCourseAssignment(assignment)}
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {activeTab === 'documents' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Documents</h2>
                  <p>Manage documents for registered institutes.</p>
                </div>
              </div>
              <div className="admin-card admin-list admin-documents-card">
                <div className="admin-documents__toolbar">
                  <label className="admin-documents__field">
                    <span>Institute</span>
                    <select
                      className="admin-inline-input"
                      value={selectedDocumentInstitute}
                      onChange={(event) => setSelectedDocumentInstitute(event.target.value)}
                    >
                      <option value="">Select an institute</option>
                      {approvedInstituteAccounts.map((account) => (
                        <option
                          key={account.id}
                          value={account.instituteId || account.id}
                        >
                          {account.instituteName ||
                            account.name ||
                            account.email ||
                            'Unnamed institute'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="admin-button admin-documents__add"
                    type="button"
                    disabled={!selectedDocumentInstitute}
                    onClick={handleOpenDocumentModal}
                  >
                    + Add New Document
                  </button>
                </div>

                {adminDocumentsLoadError && (
                  <p className="admin-message admin-message--error">{adminDocumentsLoadError}</p>
                )}
                {!selectedDocumentInstitute ? (
                  <div className="documents-empty">
                    <span className="documents-empty__icon" aria-hidden="true">▤</span>
                    <h3>Select an institute</h3>
                    <p>Choose a registered institute to view its documents.</p>
                  </div>
                ) : adminDocumentsLoading ? (
                  <LoadingSpinner label="Loading documents..." />
                ) : adminDocuments.length ? (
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
                        {adminDocuments.map((document, index) => (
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
                                <button
                                  type="button"
                                  className="documents-table__button documents-table__button--delete"
                                  disabled={deletingDocumentId === String(document.id || document._id)}
                                  onClick={() => handleDeleteDocument(document)}
                                >
                                  {deletingDocumentId === String(document.id || document._id)
                                    ? 'Deleting...'
                                    : 'Delete'}
                                </button>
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
                    <p>Documents added for this institute will appear here.</p>
                  </div>
                )}
              </div>
            </section>
          )}

          {activeTab === 'reports' && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Reports</h2>
                  <p>Review generated institute reports.</p>
                </div>
              </div>
              <div className="admin-card admin-list">
                <div className="reports-empty">
                  <span className="reports-empty__icon" aria-hidden="true">▤</span>
                  <h3>No reports yet</h3>
                  <p>Generated reports will appear here once they are available.</p>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'courses' && courseStep !== 'chapters' && editingChaptersCourse && (
            <section className="admin-chapter-page">
              <header className="chapter-page__header">
                <div>
                  <span className="chapter-page__eyebrow">Course builder</span>
                  <h2>Edit Chapters</h2>
                  <p>{editingChaptersCourse.title} · {editingChaptersCourse.chapters} chapters</p>
                </div>
                <span className="chapter-page__progress">
                  Chapter {activeChapter} of {editingChaptersCourse.chapters}
                </span>
              </header>

              <div className="chapter-page__card">
                {(courseError || courseSuccess) && (
                  <div className="chapter-page__messages">
                    {courseError && <p className="admin-message admin-message--error">{courseError}</p>}
                    {courseSuccess && <p className="admin-message admin-message--success">{courseSuccess}</p>}
                  </div>
                )}

                <div className="chapter-page__steps" aria-label="Course chapters">
                  {Array.from({ length: editingChaptersCourse.chapters }, (_, index) => index + 1).map((number) => (
                    <button
                      key={number}
                      className={`chapter-page__step${activeChapter === number ? ' chapter-page__step--active' : ''}`}
                      type="button"
                      aria-label={`Chapter ${number}`}
                      aria-current={activeChapter === number ? 'step' : undefined}
                      onClick={() => setActiveChapter(number)}
                    >
                      {number}
                    </button>
                  ))}
                </div>

                <div className="chapter-page__divider" />

                <div className="chapter-page__body">
                  <div className="chapter-page__heading">
                    <h3>Chapter {activeChapter} details</h3>
                    <p>Update the content students will see for this chapter.</p>
                  </div>

                  <div className="chapter-page__fields">
                    <div className="contact-field">
                      <label htmlFor={`edit-chapter-title-${activeChapter}`}>Chapter title</label>
                      <input
                        id={`edit-chapter-title-${activeChapter}`}
                        type="text"
                        placeholder={`Chapter ${activeChapter} title`}
                        value={chapterDrafts[activeChapter - 1]?.title || ''}
                        onChange={(event) => handleChapterDraftChange('title', event.target.value)}
                      />
                    </div>
                    <div className="contact-field">
                      <label htmlFor={`edit-chapter-time-${activeChapter}`}>Time</label>
                      <input
                        id={`edit-chapter-time-${activeChapter}`}
                        type="text"
                        placeholder="e.g. 15min"
                        value={chapterDrafts[activeChapter - 1]?.time || ''}
                        onChange={(event) => handleChapterDraftChange('time', event.target.value)}
                      />
                    </div>
                    <div className="contact-field chapter-page__field--full">
                      <label htmlFor={`edit-chapter-description-${activeChapter}`}>Description</label>
                      <textarea
                        id={`edit-chapter-description-${activeChapter}`}
                        rows="3"
                        placeholder={`Describe chapter ${activeChapter}...`}
                        value={chapterDrafts[activeChapter - 1]?.description || ''}
                        onChange={(event) => handleChapterDraftChange('description', event.target.value)}
                      />
                    </div>
                  </div>

                  <ContentBlockEditor
                    blocks={chapterDrafts[activeChapter - 1]?.blocks || []}
                    onBlocksChange={handleChapterBlocksChange}
                    sections={chapterDrafts[activeChapter - 1]?.sections || []}
                    onSectionsChange={handleChapterSectionsChange}
                                        sectionsOnly
                    programmingQuestions={programmingQuestions}
                    fetchProgrammingQuestions={fetchProgrammingQuestions}
                    onProgrammingQuestionsLoaded={setProgrammingQuestions}
                    leadingAction={
                      <button
                        className="admin-button admin-button--secondary"
                        type="button"
                        onClick={handleAddChapterSection}
                      >
                        Add Section
                      </button>
                    }
                  />

                  <div className="chapter-page__actions">
                    <button
                      className="admin-button admin-button--secondary"
                      type="button"
                      onClick={handleCancelChapters}
                    >
                      Cancel
                    </button>
                    <button
                      className="admin-button"
                      type="button"
                      onClick={handleSaveChapters}
                      disabled={courseSaving}
                    >
                      {courseSaving ? 'Saving...' : 'Save Chapters'}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'courses' && courseStep !== 'chapters' && !editingChaptersCourse && (
            <section className="admin-panel">
              <div className="admin-panel__header">
                <div>
                  <h2>Courses</h2>
                  <p>Manage the courses offered by ProAzure Academy.</p>
                </div>
                <button
                  className="admin-button"
                  type="button"
                  onClick={() => {
                    setCourseError('')
                    setCourseSuccess('')
                    setCourseStep('details')
                    setCourseDraft(null)
                    setChapterContentBlocks([])
                    setChapterSections([])
                    setChapterQuizzes([])
                    setNewChapterDrafts([])
                    setEditingCourse(null)
                    setCourseModalOpen(true)
                  }}
                >
                  Create New Course
                </button>
              </div>
              <div className="admin-card admin-list">
                <h3>Current Courses <span>{courses.length}</span></h3>
                {courseError && <p className="admin-message admin-message--error">{courseError}</p>}
                {courseSuccess && <p className="admin-message admin-message--success">{courseSuccess}</p>}
                {coursesLoading ? (
                  <LoadingSpinner label="Loading courses..." compact />
                ) : coursesLoadError ? (
                  <p className="admin-message admin-message--error">{coursesLoadError}</p>
                ) : courses.length ? (
                  <div className="admin-course-list">
                    {courses.map((course) => (
                      <article className="admin-course-card" key={course.id}>
                        <img src={course.imageUrl} alt="" />
                        <div className="admin-course-card__body">
                          <h4>{course.title}</h4>
                          <p>{course.description}</p>
                          <p className="admin-course-card__meta">
                            {course.domain} · {normalizeRole(course.targetRole)}
                          </p>
                          <p className="admin-course-card__meta">
                            {course.chapters} chapters · {course.time} · {course.startDate}
                            {course.endDate ? ` - ${course.endDate}` : ''}
                          </p>
                        </div>
                        <div className="admin-row-actions">
                          <button
                            className="admin-edit"
                            type="button"
                            onClick={() => handleEditChapters(course)}
                          >
                            Edit Chapters
                          </button>
                          <button
                            className="admin-edit"
                            type="button"
                            onClick={() => handleEditCourse(course)}
                          >
                            Edit
                          </button>
                          <button
                            className="admin-delete"
                            type="button"
                            disabled={courseDeletingId === course.id}
                            onClick={() => handleDeleteCourse(course)}
                          >
                            {courseDeletingId === course.id ? 'Deleting...' : 'Delete'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="admin-empty">No courses to display yet.</p>
                )}
              </div>
            </section>
          )}

          {activeTab === 'courses' && courseStep === 'chapters' && (
            <section className="admin-chapter-page">
              <header className="chapter-page__header">
                <div>
                  <span className="chapter-page__eyebrow">Course builder</span>
                  <h2>Course Chapters</h2>
                  <p>{courseDraft?.title || 'New course'} · {chapterCount} chapters</p>
                </div>
                <span className="chapter-page__progress">Chapter {activeChapter} of {chapterCount}</span>
              </header>

              <div className="chapter-page__card">
                {(courseError || courseSuccess) && (
                  <div className="chapter-page__messages">
                    {courseError && <p className="admin-message admin-message--error">{courseError}</p>}
                    {courseSuccess && <p className="admin-message admin-message--success">{courseSuccess}</p>}
                  </div>
                )}

                <div className="chapter-page__steps" aria-label="Course chapters">
                  {Array.from({ length: chapterCount }, (_, index) => index + 1).map((number) => (
                    <button
                      key={number}
                      className={`chapter-page__step${activeChapter === number ? ' chapter-page__step--active' : ''}`}
                      type="button"
                      aria-label={`Chapter ${number}`}
                      aria-current={activeChapter === number ? 'step' : undefined}
                      onClick={() => setActiveChapter(number)}
                    >
                      {number}
                    </button>
                  ))}
                </div>

                <div className="chapter-page__divider" />

                <div className="chapter-page__body">
                  <div className="chapter-page__heading">
                    <h3>Chapter {activeChapter} details</h3>
                    <p>Add the content students will see for this chapter.</p>
                  </div>

                  <div className="chapter-page__fields">
                    <div className="contact-field">
                      <label htmlFor={`chapter-title-${activeChapter}`}>Chapter title</label>
                      <input
                        id={`chapter-title-${activeChapter}`}
                        type="text"
                        placeholder={`Chapter ${activeChapter} title`}
                        value={newChapterDrafts[activeChapter - 1]?.title || ''}
                        onChange={(event) => handleNewChapterDraftChange('title', event.target.value)}
                      />
                    </div>
                    <div className="contact-field">
                      <label htmlFor={`chapter-time-${activeChapter}`}>Time</label>
                      <input
                        id={`chapter-time-${activeChapter}`}
                        type="text"
                        placeholder="e.g. 15min"
                        value={newChapterDrafts[activeChapter - 1]?.time || ''}
                        onChange={(event) => handleNewChapterDraftChange('time', event.target.value)}
                      />
                    </div>
                    <div className="contact-field chapter-page__field--full">
                      <label htmlFor={`chapter-description-${activeChapter}`}>Description</label>
                      <textarea
                        id={`chapter-description-${activeChapter}`}
                        rows="3"
                        placeholder={`Describe chapter ${activeChapter}...`}
                        value={newChapterDrafts[activeChapter - 1]?.description || ''}
                        onChange={(event) => handleNewChapterDraftChange('description', event.target.value)}
                      />
                    </div>
                  </div>

                  <ContentBlockEditor
                                        blocks={chapterContentBlocks[activeChapter - 1] || []}
                    onBlocksChange={handleCourseChapterBlocksChange}
                    programmingQuestions={programmingQuestions}
                    fetchProgrammingQuestions={fetchProgrammingQuestions}
                    onProgrammingQuestionsLoaded={setProgrammingQuestions}
                    sections={chapterSections[activeChapter - 1] || []}
                    onSectionsChange={handleCourseChapterSectionsChange}
                    sectionsOnly
                    leadingAction={
                      <button
                        className="admin-button admin-button--secondary"
                        type="button"
                        onClick={handleAddCourseChapterSection}
                      >
                        Add Section
                      </button>
                    }
                  />

                  <div className="chapter-page__actions">
                    <button
                      className="admin-button admin-button--secondary"
                      type="button"
                      onClick={() => {
                        setCourseStep('details')
                        setCourseDraft(null)
                        setChapterContentBlocks([])
                        setChapterSections([])
                        setChapterQuizzes([])
                        setNewChapterDrafts([])
                        setCourseError('')
                        setCourseSuccess('')
                      }}
                    >
                      Cancel
                    </button>
                    <button className="admin-button" type="button" onClick={handleSaveCourse} disabled={courseSaving}>
                      {courseSaving ? 'Saving...' : 'Save Course'}
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {activeTab === 'online-sessions' && (
            <section className="admin-panel">
              <div className="admin-panel__header admin-panel__header--sessions">
                <div>
                  <h2>Online Sessions</h2>
                  <p>Add and manage live online sessions for enrolled students.</p>
                </div>
                <button
                  className="admin-button"
                  type="button"
                  onClick={handleOpenSessionModal}
                >
                  Create Online Session
                </button>
              </div>

              {sessionSuccess && (
                <p className="admin-message admin-message--success">{sessionSuccess}</p>
              )}

              {sessionModalOpen && (
                <div className="admin-modal-backdrop" onClick={handleCloseSessionModal} />
              )}

              {sessionModalOpen && (
                <form
                  className="admin-card admin-form online-session-form online-session-form--modal"
                  onSubmit={handleSessionSubmit}
                >
                  <button
                    className="admin-modal__close"
                    type="button"
                    onClick={handleCloseSessionModal}
                    aria-label="Close online session form"
                  >
                    &times;
                  </button>
                  <h3>Create Online Session</h3>
                  <div className="admin-field">
                    <label htmlFor="admin-session-banner">Banner Image</label>
                    <input
                      id="admin-session-banner"
                      type="file"
                      accept="image/*"
                      onChange={handleSessionBannerChange}
                      required={!sessionForm.banner}
                    />
                    {sessionForm.banner && (
                      <img
                        className="online-session-preview"
                        src={sessionForm.banner}
                        alt="Selected session banner preview"
                      />
                    )}
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-session-title">Title</label>
                    <input
                      id="admin-session-title"
                      name="title"
                      type="text"
                      value={sessionForm.title}
                      onChange={handleSessionChange}
                      placeholder="e.g. Live Cloud Architecture Session"
                      required
                    />
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-session-description">Short Description</label>
                    <textarea
                      id="admin-session-description"
                      name="description"
                      value={sessionForm.description}
                      onChange={handleSessionChange}
                      placeholder="Briefly describe the session"
                      required
                    />
                  </div>
                  <div className="online-session-form__row">
                    <div className="admin-field">
                      <label htmlFor="admin-session-date">Date</label>
                      <input
                        id="admin-session-date"
                        name="date"
                        type="date"
                        value={sessionForm.date}
                        onChange={handleSessionChange}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="admin-session-time">Time</label>
                      <input
                        id="admin-session-time"
                        name="time"
                        type="time"
                        value={sessionForm.time}
                        onChange={handleSessionChange}
                        required
                      />
                    </div>
                  </div>
                  <div className="admin-field">
                    <label htmlFor="admin-session-link">Meeting Link</label>
                    <input
                      id="admin-session-link"
                      name="meetingLink"
                      type="url"
                      value={sessionForm.meetingLink}
                      onChange={handleSessionChange}
                      placeholder="https://meet.example.com/session"
                      required
                    />
                  </div>
                  {sessionError && <p className="admin-message admin-message--error">{sessionError}</p>}
                  <button
                    className="admin-button admin-id-card__submit"
                    type="submit"
                    disabled={sessionSaving}
                  >
                    {sessionSaving ? 'Adding...' : 'Add Session'}
                  </button>
                </form>
              )}

              {assignmentSession && (
                <div className="admin-modal-backdrop" onClick={handleCloseAssignmentModal} />
              )}

              {assignmentSession && (
                <form
                  className="admin-card admin-form online-session-form online-session-form--modal online-session-assignment-form"
                  onSubmit={handleAssignmentSubmit}
                >
                  <button
                    className="admin-modal__close"
                    type="button"
                    onClick={handleCloseAssignmentModal}
                    aria-label="Close assignment form"
                  >
                    &times;
                  </button>
                  <h3>Assign Online Session</h3>
                  <p className="admin-session-assignment-form__title">{assignmentSession.title}</p>
                  <div className="admin-field">
                    <label htmlFor="admin-assignment-role">Target Role</label>
                    <select
                      id="admin-assignment-role"
                      value={assignmentRole}
                      onChange={(event) => {
                        setAssignmentRole(event.target.value)
                        setAssignmentError('')
                      }}
                      required
                    >
                      <option value="" disabled>Select a role</option>
                      <option value="Student">Student</option>
                      <option value="Faculty">Faculty</option>
                    </select>
                  </div>
                  <div className="admin-field">
                    <label
                      className="admin-session-assignment-form__label"
                      htmlFor="admin-assignment-institutes"
                    >
                      Institutes <small>Hold Ctrl/Cmd to select multiple</small>
                    </label>
                    {institutesLoading ? (
                      <LoadingSpinner label="Loading institutes..." compact />
                    ) : (
                      <select
                        id="admin-assignment-institutes"
                        className="admin-session-assignment-form__institutes"
                        multiple
                        size={8}
                        value={assignmentInstituteIds}
                        onChange={handleAssignmentInstituteChange}
                        required
                      >
                        {institutes.map((institute) => {
                          const instituteId = institute.instituteId || institute.id
                          return (
                            <option key={instituteId} value={instituteId}>
                              {institute.instituteName}
                            </option>
                          )
                        })}
                      </select>
                    )}
                  </div>
                  {assignmentError && (
                    <p className="admin-message admin-message--error">{assignmentError}</p>
                  )}
                  <button
                    className="admin-button admin-id-card__submit"
                    type="submit"
                    disabled={assignmentSaving}
                  >
                    {assignmentSaving ? 'Assigning...' : 'Assign to Institutes'}
                  </button>
                </form>
              )}

              <div className="admin-card admin-list">
                  <h3>
                    Current Sessions <span>{onlineSessions.length}</span>
                  </h3>
                  {onlineSessionsLoading ? (
                    <LoadingSpinner label="Loading online sessions..." compact />
                  ) : onlineSessions.length ? (
                    <div className="admin-member-list">
                      {onlineSessions.map((session) => {
                        const assignmentCount =
                          session.assignments?.length || (session.instituteId ? 1 : 0)
                        return (
                        <article className="admin-session-row" key={session.id}>
                          <img src={session.banner} alt="" />
                          <div className="admin-session-row__details">
                            <h4>{session.title}</h4>
                            <p>{session.description}</p>
                            <span className="admin-session-row__assignment-count">
                              {assignmentCount
                                ? `Assigned to ${assignmentCount} ${assignmentCount === 1 ? 'institute' : 'institutes'}`
                                : 'Not assigned yet'}
                            </span>
                            <span>
                              {session.date}
                              {session.time ? ` • ${session.time}` : ''}
                            </span>
                            <a href={session.meetingLink} target="_blank" rel="noopener noreferrer">
                              Meeting Link
                            </a>
                          </div>
                          <div className="admin-row-actions">
                            <button
                              className="admin-button admin-button--secondary"
                              type="button"
                              onClick={() => handleOpenAssignmentModal(session)}
                            >
                              Assign
                            </button>
                            <button
                              className="admin-delete"
                              type="button"
                              onClick={() => handleSessionRemove(session.id)}
                            >
                              Remove
                            </button>
                          </div>
                        </article>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="admin-empty">No online sessions yet. Create one using the button above.</p>
                  )}
              </div>
            </section>
          )}

          {activeTab === 'initiatives' &&
            (selectedInitiative ? (
              <section className="admin-panel">
                <div className="admin-panel__header">
                  <div>
                    <button
                      className="admin-button admin-button--secondary"
                      type="button"
                      onClick={handleBackToInitiatives}
                      aria-label="Back to all initiatives"
                      title="Back to all initiatives"
                    >
                      &larr;
                    </button>
                    <h2 className="admin-initiative-detail__title">{selectedInitiative.title}</h2>
                    <p>{selectedInitiative.description}</p>
                  </div>
                </div>

                {error && <p className="admin-message admin-message--error">{error}</p>}
                {success && <p className="admin-message admin-message--success">{success}</p>}

                {initiativeLoading ? (
                  <LoadingSpinner label="Loading initiative..." compact />
                ) : initiativeLoadError ? (
                  <p className="admin-message admin-message--error">{initiativeLoadError}</p>
                ) : (
                  <div className="admin-team-layout">
                    <form
                      className="admin-card admin-form admin-id-card admin-id-card--rectangle"
                      ref={frameworkFormRef}
                      onSubmit={handleFrameworkSubmit}
                    >
                      <h3>Framework Image</h3>
                      <div className="admin-field">
                        <label className="admin-id-card__photo" htmlFor="admin-framework-photo">
                          {(frameworkPreview || initiativeData?.frameworkImageUrl) ? (
                            <img
                              src={frameworkPreview || initiativeData.frameworkImageUrl}
                              alt="Selected framework preview"
                            />
                          ) : (
                            <span className="admin-id-card__photo-empty">
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <rect x="3" y="5" width="18" height="14" rx="2" />
                                <circle cx="9" cy="10" r="2" />
                                <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                              </svg>
                              <strong>Choose Image</strong>
                              <small>Click to upload a framework image</small>
                            </span>
                          )}
                        </label>
                        <input
                          id="admin-framework-photo"
                          className="admin-id-card__file"
                          name="photo"
                          type="file"
                          accept="image/*"
                          ref={frameworkFileInputRef}
                          onChange={handleFrameworkChange}
                        />
                      </div>
                      {initiativeData?.frameworkImageUrl && (
                        <div className="admin-field">
                          <p className="admin-current-label">Current Image</p>
                          <button className="admin-delete" type="button" onClick={handleFrameworkRemove}>
                            Remove Image
                          </button>
                        </div>
                      )}
                      <button className="admin-button admin-id-card__submit" type="submit" disabled={frameworkSaving}>
                        {frameworkSaving ? 'Saving...' : 'Save Framework Image'}
                      </button>
                    </form>

                    <div className="admin-card admin-list admin-university-table-card">
                      <h3>
                        Programs <span>{initiativeData?.programs?.length || 0}</span>
                      </h3>
                      <div className="admin-data-table">
                        <table>
                          <thead>
                            <tr>
                              <th>Sr.No</th>
                              <th>Program Name</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(initiativeData?.programs || []).map((program, index) => (
                              <tr key={program.id}>
                                <td>{index + 1}</td>
                                <td>
                                  {editingProgramId === program.id ? (
                                    <input
                                      className="admin-inline-input"
                                      type="text"
                                      value={editingProgramName}
                                      onChange={(event) => setEditingProgramName(event.target.value)}
                                      onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                          event.preventDefault()
                                          handleSaveProgram(program)
                                        }
                                      }}
                                    />
                                  ) : (
                                    program.name
                                  )}
                                </td>
                                <td>
                                  <div className="admin-row-actions">
                                    {editingProgramId === program.id ? (
                                      <>
                                        <button
                                          className="admin-edit"
                                          type="button"
                                          onClick={() => handleSaveProgram(program)}
                                          disabled={programSaving}
                                        >
                                          Save
                                        </button>
                                        <button
                                          className="admin-inline-cancel"
                                          type="button"
                                          onClick={handleCancelEditProgram}
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          className="admin-edit"
                                          type="button"
                                          onClick={() => handleStartEditProgram(program)}
                                        >
                                          Edit
                                        </button>
                                        <button
                                          className="admin-delete"
                                          type="button"
                                          onClick={() => handleProgramDelete(program)}
                                        >
                                          Remove
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                            <tr className="admin-university-add-row">
                              <td>{(initiativeData?.programs?.length || 0) + 1}</td>
                              <td>
                                <input
                                  className="admin-inline-input"
                                  type="text"
                                  placeholder="e.g. Faculty Development Program"
                                  value={newProgramName}
                                  onChange={(event) => setNewProgramName(event.target.value)}
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                      event.preventDefault()
                                      handleAddProgramFromRow()
                                    }
                                  }}
                                />
                              </td>
                              <td>
                                <button
                                  className="admin-edit"
                                  type="button"
                                  onClick={handleAddProgramFromRow}
                                  disabled={programSaving}
                                >
                                  {programSaving ? 'Adding...' : 'Add Program'}
                                </button>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            ) : (
              <section className="admin-panel">
                <div className="admin-panel__header">
                  <div>
                    <h2>Initiatives</h2>
                    <p>Select an initiative to manage its framework image and programs.</p>
                  </div>
                </div>

                <div className="admin-initiatives-grid">
                  {initiatives.map((initiative) => (
                    <button
                      className="admin-card admin-initiative-card"
                      key={initiative.slug}
                      type="button"
                      onClick={() => handleOpenInitiative(initiative)}
                    >
                      <h3>{initiative.title}</h3>
                      <p>{initiative.description}</p>
                    </button>
                  ))}
                </div>
              </section>
            ))}
        </main>

        {profileMember && (
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="member-profile-title">
            <div className="admin-modal__card">
              <div className="admin-modal__header">
                <div>
                  <h2 id="member-profile-title">Profile: {profileMember.name}</h2>
                  <p>Add an about paragraph shown on the public executive team profile.</p>
                </div>
                <button
                  className="admin-modal__close"
                  type="button"
                  aria-label="Close profile editor"
                  onClick={handleCloseProfile}
                >
                  ×
                </button>
              </div>
              <form className="admin-member-profile-form" onSubmit={handleProfileSubmit}>
                <div className="contact-field">
                  <label htmlFor="member-profile-about">About {profileMember.name}</label>
                  <textarea
                    id="member-profile-about"
                    rows="10"
                    value={profileAbout}
                    onChange={(event) => setProfileAbout(event.target.value)}
                    placeholder="Write a short biography, area of expertise, and highlights."
                  />
                  <small className="admin-field-hint">
                    Line breaks are preserved. Use **text** for bold.
                  </small>
                </div>
                {profileAbout.trim() ? (
                  <div className="admin-member-profile-preview">
                    <span>Live preview</span>
                    <ExecutiveAbout text={profileAbout} />
                  </div>
                ) : null}
                {error && <p className="admin-message admin-message--error">{error}</p>}
                <div className="admin-modal__actions">
                  <button
                    className="admin-button admin-button--secondary"
                    type="button"
                    onClick={handleCloseProfile}
                  >
                    Cancel
                  </button>
                  <button className="admin-button" type="submit" disabled={profileSaving}>
                    {profileSaving ? 'Saving...' : 'Save Profile'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {documentModalOpen && activeTab === 'documents' && (
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="add-document-title">
            <div className="admin-modal__card">
              <div className="admin-modal__header">
                <div>
                  <h2 id="add-document-title">Add New Document</h2>
                  <p>Upload a document for the selected institute.</p>
                </div>
                <button
                  className="admin-modal__close"
                  type="button"
                  aria-label="Close"
                  onClick={handleCloseDocumentModal}
                >
                  ×
                </button>
              </div>
              <form className="admin-document-form" onSubmit={handleDocumentSubmit}>
                {documentError && (
                  <p className="admin-message admin-message--error">{documentError}</p>
                )}
                <div className="contact-field">
                  <label htmlFor="document-institute">Institute Name</label>
                  <select
                    id="document-institute"
                    className="admin-inline-input"
                    value={selectedDocumentInstitute}
                    disabled
                  >
                    <option value={selectedDocumentInstitute}>{selectedInstituteLabel}</option>
                  </select>
                </div>
                <div className="contact-field">
                  <label htmlFor="document-title">Title / Document Name</label>
                  <input
                    id="document-title"
                    type="text"
                    value={documentTitle}
                    onChange={(event) => setDocumentTitle(event.target.value)}
                    placeholder="e.g. MoU 2026"
                    required
                  />
                </div>
                <div className="contact-field">
                  <label htmlFor="document-file">Document File</label>
                  <div className="admin-document-file">
                    <input
                      id="document-file"
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={handleDocumentFileChange}
                      hidden
                    />
                    <label className="admin-button admin-button--secondary" htmlFor="document-file">
                      Select File
                    </label>
                    <span>{documentFileName || 'No file selected'}</span>
                  </div>
                </div>
                <div className="admin-modal__actions">
                  <button
                    className="admin-button admin-button--secondary"
                    type="button"
                    onClick={handleCloseDocumentModal}
                  >
                    Cancel
                  </button>
                  <button className="admin-button" type="submit" disabled={documentSaving}>
                    {documentSaving ? 'Uploading…' : 'Add Document'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {courseModalOpen && activeTab === 'courses' && (
          <div className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="create-course-title">
            <div className="admin-modal__card">
              <div className="admin-modal__header">
                <div>
                  <h2 id="create-course-title">{editingCourse ? 'Edit Course' : 'Create New Course'}</h2>
                  <p>{editingCourse ? 'Update the details for this course.' : 'Add the details for a new course.'}</p>
                </div>
                <button
                  className="admin-modal__close"
                  type="button"
                  aria-label="Close"
                  onClick={handleCloseCourseModal}
                >
                  ×
                </button>
              </div>
              <form
                key={editingCourse?.id || 'new-course'}
                className="admin-course-form"
                onSubmit={handleCreateCourse}
              >
                {(courseError || courseSuccess) && (
                  <div className="admin-course-form__messages">
                    {courseError && <p className="admin-message admin-message--error">{courseError}</p>}
                    {courseSuccess && <p className="admin-message admin-message--success">{courseSuccess}</p>}
                  </div>
                )}
                <div className="admin-course-form__row">
                  <div className="contact-field">
                    <label htmlFor="course-banner">Banner image</label>
                    <input id="course-banner" name="banner" type="file" accept="image/*" />
                    {editingCourse && <small className="admin-field-hint">Leave empty to keep the current banner.</small>}
                  </div>
                  <div className="contact-field">
                    <label htmlFor="course-title">Course name/title</label>
                    <input
                      id="course-title"
                      name="title"
                      type="text"
                      placeholder="e.g. Digital Literacy Essentials"
                      defaultValue={editingCourse?.title || ''}
                    />
                  </div>
                </div>
                <div className="admin-course-form__row">
                  <div className="contact-field admin-course-form__field--wide">
                    <label htmlFor="course-description">Description</label>
                    <textarea
                      id="course-description"
                      name="description"
                      rows="2"
                      placeholder="Describe the course..."
                      defaultValue={editingCourse?.description || ''}
                    />
                  </div>
                </div>
                <div className="admin-course-form__row">
                  <div className="contact-field">
                    <label htmlFor="course-domain">Domain</label>
                    <select id="course-domain" name="domain" defaultValue={editingCourse?.domain || ''}>
                      <option value="" disabled>Select a domain</option>
                      {courseDomains.map((domain) => (
                        <option key={domain} value={domain}>{domain}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="admin-course-form__row">
                  <div className="contact-field">
                    <label htmlFor="course-chapters">No. of chapters</label>
                    <input
                      id="course-chapters"
                      name="chapters"
                      type="number"
                      min="1"
                      placeholder="e.g. 12"
                      defaultValue={editingCourse?.chapters ?? ''}
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="course-time">Time</label>
                    <input
                      id="course-time"
                      name="time"
                      type="text"
                      placeholder="e.g. 15min"
                      defaultValue={editingCourse?.time || ''}
                    />
                  </div>
                </div>
                <div className="admin-course-form__row">
                  <div className="contact-field">
                    <label htmlFor="course-start-date">Start date (optional)</label>
                    <input
                      id="course-start-date"
                      name="startDate"
                      type="date"
                      defaultValue={editingCourse?.startDate || ''}
                    />
                  </div>
                  <div className="contact-field">
                    <label htmlFor="course-end-date">End date (optional)</label>
                    <input
                      id="course-end-date"
                      name="endDate"
                      type="date"
                      defaultValue={editingCourse?.endDate || ''}
                    />
                  </div>
                </div>
                <div className="admin-modal__actions">
                  <button
                    className="admin-button admin-button--secondary"
                    type="button"
                    onClick={handleCloseCourseModal}
                  >
                    Cancel
                  </button>
                  <button className="admin-button" type="submit" disabled={courseSaving}>
                    {courseSaving
                      ? editingCourse
                        ? 'Saving...'
                        : 'Creating...'
                      : editingCourse
                        ? 'Save Changes'
                        : 'Create Course'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {instituteModalOpen && activeTab === 'institute-profile' && (
          <div
            className="institute-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="institute-modal-title"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closeInstituteModal()
            }}
          >
            <div className="institute-modal__card">
              <div className="institute-modal__header">
                <div>
                  <h2 id="institute-modal-title">
                    {editingInstituteProfile?.id
                      ? 'Edit Institute Profile'
                      : 'Create Institute Profile'}
                  </h2>
                  <p>
                    {editingInstituteProfile?.id
                      ? 'Update the institute details below.'
                      : 'Fill in the institute details below.'}
                  </p>
                </div>
                <button
                  className="admin-modal__close"
                  type="button"
                  aria-label="Close"
                  onClick={closeInstituteModal}
                >
                  ×
                </button>
              </div>

              <form
                key={editingInstituteProfile?.id || 'new-institute'}
                className="institute-modal__form"
                onSubmit={handleInstituteProfileSubmit}
              >
                <div className="institute-modal__body">
                  <div className="institute-modal__logo">
                    <label htmlFor="institute-logo">Logo</label>
                    <label className="institute-modal__logo-label" htmlFor="institute-logo">
                      {instituteLogoPreview ? (
                        <img src={instituteLogoPreview} alt="Institute logo preview" />
                      ) : (
                        <span className="admin-id-card__photo-empty">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="5" width="18" height="14" rx="2" />
                            <circle cx="9" cy="10" r="2" />
                            <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                          </svg>
                          <strong>Choose Logo</strong>
                          <small>PNG, JPG or WEBP up to 8 MB</small>
                        </span>
                      )}
                    </label>
                    <input
                      id="institute-logo"
                      className="admin-id-card__file"
                      name="photo"
                      type="file"
                      accept="image/*"
                      ref={instituteLogoInputRef}
                      onChange={handleInstituteLogoChange}
                    />
                    <div className="institute-modal__logo-actions">
                      <button
                        className="institute-modal__logo-button"
                        type="button"
                        onClick={handleRemoveInstituteLogo}
                        disabled={!instituteLogo || instituteLogoDeleting}
                      >
                        Remove
                      </button>
                      <button
                        className="institute-modal__logo-button institute-modal__logo-button--danger"
                        type="button"
                        onClick={handleDeleteInstituteLogo}
                        disabled={!editingInstituteProfile?.id || !editingInstituteProfile?.logoUrl || instituteLogoDeleting}
                      >
                        {instituteLogoDeleting ? 'Deleting...' : 'Delete'}
                      </button>
                    </div>
                  </div>

                  <div className="institute-modal__fields">
                    <div className="admin-field institute-modal__field--wide">
                      <label htmlFor="institute-id">Institute ID</label>
                      <input
                        id="institute-id"
                        name="instituteId"
                        type="text"
                        value={instituteId}
                        readOnly
                        autoComplete="off"
                      />
                    </div>
                    <div className="admin-field institute-modal__field--wide">
                      <label htmlFor="institute-name">Institute Name</label>
                      <input
                        id="institute-name"
                        name="instituteName"
                        type="text"
                        placeholder="e.g. St. Xavier's College"
                        defaultValue={editingInstituteProfile?.instituteName || ''}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-type">Institute Type</label>
                      <input
                        id="institute-type"
                        name="instituteType"
                        type="text"
                        placeholder="e.g. University, College, Training Institute"
                        defaultValue={editingInstituteProfile?.instituteType || ''}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-registration-number">Institute Code</label>
                      <input
                        id="institute-registration-number"
                        name="instituteCode"
                        type="text"
                        placeholder="e.g. REG/2024/00123"
                        defaultValue={editingInstituteProfile?.instituteCode || ''}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-established-year">Established Year</label>
                      <input
                        id="institute-established-year"
                        name="establishedYear"
                        type="text"
                        inputMode="numeric"
                        placeholder="e.g. 1998"
                        defaultValue={editingInstituteProfile?.establishedYear || ''}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-affiliation">Affiliated University / Board</label>
                      <input
                        id="institute-affiliation"
                        name="affiliatedUniversityBoard"
                        type="text"
                        placeholder="e.g. University of Delhi / CBSE"
                        defaultValue={editingInstituteProfile?.affiliatedUniversityBoard || ''}
                      />
                    </div>
                    <div className="admin-field institute-modal__field--wide">
                      <label htmlFor="institute-location">Location</label>
                      <input
                        id="institute-location"
                        name="location"
                        type="text"
                        placeholder="e.g. Jaipur, Rajasthan"
                        defaultValue={editingInstituteProfile?.location || ''}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-departments">Departments</label>
                      <textarea
                        id="institute-departments"
                        name="departments"
                        rows="2"
                        placeholder="e.g. Computer Science, Mechanical Engineering, Commerce"
                        defaultValue={editingInstituteProfile?.departments || ''}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor="institute-courses">Courses Offered</label>
                      <textarea
                        id="institute-courses"
                        name="coursesOffered"
                        rows="2"
                        placeholder="e.g. B.Tech, M.Tech, Diploma in IT"
                        defaultValue={editingInstituteProfile?.coursesOffered || ''}
                      />
                    </div>
                  </div>
                </div>

                <div className="institute-modal__footer">
                  {instituteError && (
                    <p className="admin-message admin-message--error">{instituteError}</p>
                  )}
                  {instituteSuccess && (
                    <p className="admin-message admin-message--success">{instituteSuccess}</p>
                  )}
                  <div className="institute-modal__actions">
                    <button
                      className="admin-button admin-button--secondary"
                      type="button"
                      onClick={closeInstituteModal}
                      disabled={instituteSaving}
                    >
                      Cancel
                    </button>
                    <button className="admin-button" type="submit" disabled={instituteSaving}>
                      {instituteSaving
                        ? 'Saving...'
                        : editingInstituteProfile?.id
                          ? 'Save Changes'
                          : 'Create Institute Profile'}
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
