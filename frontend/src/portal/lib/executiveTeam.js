import { createApiClient } from '../../vendor/proazure/api-client.js'
import { firebaseAuth } from '../../lib/firebase.js'
import { showToast } from '../../lib/toast.js'
import { getScopedStorageKey } from '../../lib/userData.js'

import { API_BASE } from '@/lib/apiConfig.js'
const TOKEN_KEY = 'proazure-admin-token'

export function getAdminToken() {
  return null
}

export function setAdminToken() {}

export function clearAdminToken() {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
  } catch {
    // Ignore storage access errors.
  }
}

export function isAdminAuthenticated() {
  return typeof document !== 'undefined' && /(?:^|;\s*)csrf_token=/.test(document.cookie || '')
}

const apiClient = createApiClient({
  baseUrl: API_BASE,
  getToken: getAdminToken,
})

async function request(path, options = {}) {
  const { timeoutMs, authToken, successMessage, skipSuccessToast, ...fetchOptions } = options
  const method = String(options.method || fetchOptions.method || 'GET').toUpperCase()
  const isMutation = method !== 'GET'
  const skipToast = path.includes('/auth/') || path.includes('/login') || path.includes('/mfa/') || path.includes('/enrollments/') || path.includes('/profiles/')
  try {
    const result = await apiClient.request(path, { ...fetchOptions, authToken, timeoutMs })
    if (isMutation && !skipToast && !skipSuccessToast) {
      const label =
        successMessage ||
        (method === 'DELETE' ? 'Deleted successfully.' : method === 'POST' ? 'Added successfully.' : 'Updated successfully.')
      showToast(label, 'success')
    }
    return result
  } catch (error) {
    if (error?.name === 'AbortError') {
      const timeoutError = new Error('Verification timed out. Please try again.')
      if (isMutation && !skipToast) showToast(timeoutError.message, 'error')
      throw timeoutError
    }
    if (isMutation && !skipToast) showToast(error?.message || 'Action failed.', 'error')
    throw error
  }
}

export function verifyLoginCaptcha(turnstileToken) {
  return request('/auth/login', {
    method: 'POST',
    timeoutMs: 10000,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 'cf-turnstile-response': turnstileToken }),
  })
}

export function sendLoginOtp(idToken, turnstileToken = '') {
  return request('/auth/login-otp/send', {
    method: 'POST',
    timeoutMs: 10000,
    authToken: idToken,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 'cf-turnstile-response': turnstileToken }),
  })
}

export function verifyLoginOtpCode(email, otp, challengeToken = '', turnstileToken = '') {
  return request('/auth/login-otp/verify', {
    method: 'POST',
    timeoutMs: 10000,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp, challengeToken, 'cf-turnstile-response': turnstileToken }),
  })
}

export function verifyRegistrationCaptcha(turnstileToken) {
  return request('/auth/register', {
    method: 'POST',
    timeoutMs: 10000,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 'cf-turnstile-response': turnstileToken }),
  })
}

export async function sendVerificationEmail(user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user, true)
  return request('/auth/send-verification-email', {
    method: 'POST',
    timeoutMs: 10000,
    authToken,
    headers: { 'Content-Type': 'application/json' },
  })
}

export function createRegistrationApproval({ name, role, instituteId, instituteName }) {
  // Force a fresh token so the server sees the email_verified claim that was
  // set when the user clicked the verification link.
  return getFirebaseAuthToken(firebaseAuth.currentUser, true).then((authToken) =>
    request('/approvals/register', {
      method: 'POST',
      authToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, role, instituteId, instituteName }),
    }),
  )
}

export function fetchRegistrationStatus() {
  // No `role` filter: backend returns first approved match; caller uses `approval.role`.
  return getFirebaseAuthToken().then((authToken) =>
    request('/approvals/status', { authToken }),
  )
}

export function fetchRegistrations() {
  return request('/approvals')
}

export function approveRegistration(id) {
  return request(`/approvals/${encodeURIComponent(id)}/approve`, { method: 'POST' })
}

export function rejectRegistration(id) {
  return request(`/approvals/${encodeURIComponent(id)}/reject`, { method: 'POST' })
}

async function getFirebaseAuthToken(user = firebaseAuth.currentUser, forceRefresh = false) {
  if (!user) throw new Error('Please log in again.')
  return user.getIdToken(forceRefresh)
}

export async function fetchInstituteStudents(user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const data = await request('/approvals/institute-students', { authToken })
  return data.students || []
}

export async function approveInstituteStudent(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-students/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    authToken,
  })
}

export async function rejectInstituteStudent(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-students/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    authToken,
  })
}

export async function fetchInstituteFaculty(user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const data = await request('/approvals/institute-faculty', { authToken })
  return data.faculty || []
}

export async function approveInstituteFaculty(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-faculty/${encodeURIComponent(id)}/approve`, {
    method: 'POST',
    authToken,
  })
}

export async function rejectInstituteFaculty(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-faculty/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    authToken,
  })
}

export async function setInstituteStudentActive(id, active, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(
    `/approvals/institute-students/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`,
    { method: 'POST', authToken },
  )
}

export async function deleteInstituteStudent(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-students/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    authToken,
  })
}

export async function setInstituteFacultyActive(id, active, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(
    `/approvals/institute-faculty/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`,
    { method: 'POST', authToken },
  )
}

export async function deleteInstituteFaculty(id, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  return request(`/approvals/institute-faculty/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    authToken,
  })
}

export async function fetchMyInstituteProfile(user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const data = await request('/institute-profile/mine', { authToken })
  return data.profile || null
}

export async function fetchMyDocuments(user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const data = await request('/documents/mine', { authToken })
  return data.documents || []
}

export function fetchAdminUsers({ search = '', role = '' } = {}) {
  const query = new URLSearchParams()
  if (search) query.set('search', search)
  if (role) query.set('role', role)
  return request(`/users${query.toString() ? `?${query.toString()}` : ''}`).then(
    (data) => data.users || [],
  )
}

export function deleteAdminUser(source, id) {
  return request(`/users/${encodeURIComponent(source)}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}

export function setAdminUserActive(source, id, active) {
  return request(
    `/users/${encodeURIComponent(source)}/${encodeURIComponent(id)}/${active ? 'activate' : 'deactivate'}`,
    { method: 'POST' },
  )
}

export function loginAdmin(email, password, turnstileToken) {
  return request('/admin/login', {
    method: 'POST',
    timeoutMs: 10000,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password,
      'cf-turnstile-response': turnstileToken,
    }),
  })
}

export function fetchTeamMembers() {
  return request('/executive-team')
}

export function addTeamMember({ photo, name, designation }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('name', name)
  body.append('designation', designation)
  return request('/executive-team', { method: 'POST', body })
}

export function updateTeamMember(id, { photo, name, designation }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('name', name)
  body.append('designation', designation)
  return request(`/executive-team/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deleteTeamMember(id) {
  return request(`/executive-team/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchAwards() {
  return request('/awards-certificates')
}

export function addAward({ photo, title }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('title', title)
  return request('/awards-certificates', { method: 'POST', body })
}

export function updateAward(id, { photo, title }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('title', title)
  return request(`/awards-certificates/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deleteAward(id) {
  return request(`/awards-certificates/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

const ENROLLED_COURSES_KEY = 'proazure-enrolled-courses'
const LEGACY_LEARNING_KEYS = [
  ENROLLED_COURSES_KEY,
  'proazure-course-progress',
  'proazure-quiz-results',
]
const SERVER_ENROLLED_COURSES_KEY = 'proazure-server-enrolled-courses'
const SERVER_COURSE_PROGRESS_KEY = 'proazure-server-course-progress'

const serverEnrolledCourseIdsByUser = new Map()
const serverCourseProgressByUser = new Map()

function normalizeServerEnrolledCourseIds(enrolledCourseIds) {
  if (!Array.isArray(enrolledCourseIds)) return []
  return [...new Set(enrolledCourseIds.map(String).filter(Boolean))]
}

const ENROLLED_CACHE_KEY = 'proazure-enrolled-course-ids'

function readCachedEnrolledCourseIds(user) {
  try {
    const raw = localStorage.getItem(getScopedStorageKey(ENROLLED_CACHE_KEY, user))
    const parsed = raw ? JSON.parse(raw) : []
    return normalizeServerEnrolledCourseIds(parsed)
  } catch {
    return []
  }
}

function writeCachedEnrolledCourseIds(enrolledCourseIds, user) {
  const normalized = normalizeServerEnrolledCourseIds(enrolledCourseIds)
  try {
    localStorage.setItem(getScopedStorageKey(ENROLLED_CACHE_KEY, user), JSON.stringify(normalized))
  } catch {}
  return normalized
}

function cacheServerEnrolledCourseIds(enrolledCourseIds, user) {
  const normalized = normalizeServerEnrolledCourseIds(enrolledCourseIds)
  serverEnrolledCourseIdsByUser.set(getScopedStorageKey(SERVER_ENROLLED_COURSES_KEY, user), normalized)
  writeCachedEnrolledCourseIds(normalized, user)
  return normalized
}

function cacheServerProgress(courseId, progress, user) {
  const key = getScopedStorageKey(SERVER_COURSE_PROGRESS_KEY, user)
  const progressByCourseId = serverCourseProgressByUser.get(key) || {}
  progressByCourseId[String(courseId)] = progress
  serverCourseProgressByUser.set(key, progressByCourseId)
  return progress
}

function removeLegacyLearningStorage(user) {
  if (typeof window === 'undefined') return
  LEGACY_LEARNING_KEYS.forEach((baseKey) => {
    try {
      window.localStorage.removeItem(getScopedStorageKey(baseKey, user))
    } catch {
      return undefined
    }
  })
}

export function loadEnrolledCourseIds(user = firebaseAuth.currentUser) {
  const key = getScopedStorageKey(SERVER_ENROLLED_COURSES_KEY, user)
  const stored = serverEnrolledCourseIdsByUser.get(key)
  if (Array.isArray(stored)) return normalizeServerEnrolledCourseIds(stored)
  const cached = readCachedEnrolledCourseIds(user)
  if (cached.length) serverEnrolledCourseIdsByUser.set(key, cached)
  return cached
}

export function enrollCourse(courseId, user = firebaseAuth.currentUser) {
  if (!courseId) return loadEnrolledCourseIds(user)

  const key = getScopedStorageKey(SERVER_ENROLLED_COURSES_KEY, user)
  const enrolledCourseIds = loadEnrolledCourseIds(user)
  if (!enrolledCourseIds.includes(String(courseId))) {
    enrolledCourseIds.push(String(courseId))
  }
  const normalized = normalizeServerEnrolledCourseIds(enrolledCourseIds)
  serverEnrolledCourseIdsByUser.set(key, normalized)
  writeCachedEnrolledCourseIds(normalized, user)
  showToast('Enrolled in course successfully.', 'success')
  return normalized
}

export function getCourseCompletionPercentage(courseId, chapterCount, user = firebaseAuth.currentUser) {
  const totalChapters = Number(chapterCount) || 0
  if (!courseId || totalChapters <= 0) return 0

  const completedChapters = getLearningProgress(courseId, user).completedChapters
  const completedCount = new Set(Array.isArray(completedChapters) ? completedChapters : []).size
  return Math.min(100, Math.round((completedCount / totalChapters) * 100))
}

export function getLearningProgress(courseId, user = firebaseAuth.currentUser) {
  const key = getScopedStorageKey(SERVER_COURSE_PROGRESS_KEY, user)
  const progressByCourseId = serverCourseProgressByUser.get(key)
  if (!courseId || !progressByCourseId) return { completedChapters: [], quizResults: {} }
  return progressByCourseId[String(courseId)] || { completedChapters: [], quizResults: {} }
}

export async function syncLearningState(user = firebaseAuth.currentUser) {
  if (!user) {
    serverEnrolledCourseIdsByUser.clear()
    serverCourseProgressByUser.clear()
    removeLegacyLearningStorage(user)
    return { enrolledCourseIds: [], progressByCourseId: {} }
  }

  let enrolledCourseIds
  let serverLearning = null
  try {
    serverLearning = await fetchServerLearningState(user)
    const serverIds = normalizeServerEnrolledCourseIds(serverLearning?.enrolledCourseIds)
    const cachedIds = readCachedEnrolledCourseIds(user)
    enrolledCourseIds = cacheServerEnrolledCourseIds([...new Set([...serverIds, ...cachedIds])], user)
  } catch {
    enrolledCourseIds = loadEnrolledCourseIds(user)
  }

  const progressByCourseId = {}
  const serverProgress =
    serverLearning?.progressByCourseId && typeof serverLearning.progressByCourseId === 'object'
      ? serverLearning.progressByCourseId
      : null
  const missingProgressIds = []

  enrolledCourseIds.forEach((courseId) => {
    const progress = serverProgress?.[courseId] ?? serverProgress?.[String(courseId)]
    if (progress) {
      progressByCourseId[courseId] = progress
      cacheServerProgress(courseId, progress, user)
      return
    }
    missingProgressIds.push(courseId)
  })

  // Older servers may not return progress in the enrollment response, and a
  // just-cached enrollment can be missing from it. Fetch only those gaps.
  await Promise.all(
    missingProgressIds.map(async (courseId) => {
      try {
        const progress = await fetchLearningProgress(courseId, user)
        progressByCourseId[courseId] = progress
        cacheServerProgress(courseId, progress, user)
      } catch {
        progressByCourseId[courseId] = { completedChapters: [], quizResults: {}, percentage: 0, completion: 0 }
      }
    }),
  )

  removeLegacyLearningStorage(user)
  return { enrolledCourseIds, progressByCourseId }
}

const COURSE_CACHE_TTL = 5 * 60 * 1000
let courseCache = null
let courseCacheAt = 0
let courseRequest = null

export function fetchCourses({ force = false } = {}) {
  const now = Date.now()

  if (!force && courseCache && now - courseCacheAt < COURSE_CACHE_TTL) {
    return Promise.resolve(courseCache)
  }
  if (!force && courseRequest) return courseRequest

  courseRequest = request('/courses')
    .then((data) => {
      courseCache = data
      courseCacheAt = Date.now()
      return data
    })
    .finally(() => {
      courseRequest = null
    })

  return courseRequest
}

export function invalidateCoursesCache() {
  courseCache = null
  courseCacheAt = 0
  courseRequest = null
  courseDetailCache.clear()
}

export function fetchCourseAssignments() {
  return request('/course-assignments').then((data) => data.assignments || [])
}

export async function fetchAssignedCourseIds(role = '', user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const query = new URLSearchParams()
  if (role) query.set('role', role)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return request(`/course-assignments/available${suffix}`, { authToken })
}

export function assignCourse(values) {
  return request('/course-assignments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  })
}

export function deleteCourseAssignment(id) {
  return request(`/course-assignments/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function fetchAssignedCourses(role = '', user = firebaseAuth.currentUser) {
  const [coursesData, assignmentData] = await Promise.all([
    fetchCourses(),
    fetchAssignedCourseIds(role, user),
  ])
  const assignedIds = new Set((assignmentData.assignedCourseIds || []).map(String))
  const courses = (coursesData.courses || []).filter((course) => assignedIds.has(String(course.id)))

  return {
    courses,
    reason: assignmentData.reason || '',
    role: assignmentData.role || String(role || ''),
    instituteId: assignmentData.instituteId || '',
  }
}

export async function checkCourseAccess(courseId, role, user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const query = new URLSearchParams({ courseId: String(courseId || '') })
  if (role) query.set('role', role)
  return request(`/course-assignments/access?${query.toString()}`, { authToken })
}

export async function registerForCourse(courseId, role, user = firebaseAuth.currentUser) {
  const access = await checkCourseAccess(courseId, role, user)
  if (!access.eligible) {
    return { ok: false, reason: access.reason || 'You cannot register for this course.', access }
  }

  const enrollment = await enrollCourseOnServer(courseId, user)
  const enrolledCourseIds = cacheServerEnrolledCourseIds(enrollment?.enrolledCourseIds, user)
  showToast('Enrolled in course successfully.', 'success')
  return {
    ok: true,
    enrolledCourseIds,
    access,
  }
}

export function fetchOnlineSessions() {
  return request('/online-sessions').then((data) => data.sessions || [])
}

export function createOnlineSession(values) {
  return request('/online-sessions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  })
}

export function assignOnlineSession(id, assignments) {
  return request(`/online-sessions/${encodeURIComponent(id)}/assign`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ assignments }),
  })
}

export function deleteOnlineSession(id) {
  return request(`/online-sessions/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function fetchMyOnlineSessions(role = '', user = firebaseAuth.currentUser) {
  const authToken = await getFirebaseAuthToken(user)
  const query = new URLSearchParams()
  if (role) query.set('role', role)
  const suffix = query.toString() ? `?${query.toString()}` : ''
  return request(`/online-sessions/mine${suffix}`, { authToken })
}

export function fetchCourse(id) {
  return request(`/courses/${encodeURIComponent(id)}`)
}

function serializeCourseBlocks(blocks, body) {
  return (blocks || []).map((block) => {
    const hasFile = Boolean(block.file && typeof block.file !== 'string')
    const assetField = hasFile ? `asset_${block.id}` : ''
    if (hasFile) body.append(assetField, block.file)

    const { file, ...rest } = block
    return {
      ...rest,
      assetField,
      fileName: hasFile ? block.file.name : block.fileName || '',
    }
  })
}

function appendCourseFields(body, values) {
  if (values.banner && typeof values.banner !== 'string') body.append('banner', values.banner)
  body.append('title', values.title)
  body.append('description', values.description)
  body.append('domain', values.domain)
  body.append('targetRole', values.targetRole)
  body.append('chapters', values.chapters)
  body.append('time', values.time)
  if (values.startDate) body.append('startDate', values.startDate)
  if (values.endDate) body.append('endDate', values.endDate)

  if (Array.isArray(values.chapterDetails)) {
    const chapterDetails = values.chapterDetails.map((chapter) => ({
      ...chapter,
      blocks: serializeCourseBlocks(chapter.blocks, body),
      sections: (chapter.sections || []).map((section) => ({
        ...section,
        blocks: serializeCourseBlocks(section.blocks, body),
      })),
    }))
    body.append('chapterDetails', JSON.stringify(chapterDetails))
  }
}

export function addCourse(values) {
  const body = new FormData()
  appendCourseFields(body, values)
  return request('/courses', { method: 'POST', body })
}

export function updateCourse(id, values) {
  const body = new FormData()
  appendCourseFields(body, values)
  return request(`/courses/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deleteCourse(id) {
  return request(`/courses/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchPartners() {
  return request('/corporate-partners')
}

export function addPartner({ photo, name }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('name', name)
  return request('/corporate-partners', { method: 'POST', body })
}

export function updatePartner(id, { photo, name }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('name', name)
  return request(`/corporate-partners/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deletePartner(id) {
  return request(`/corporate-partners/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchPlacements() {
  return request('/placements')
}

export function addPlacement({ photo, name }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('name', name)
  return request('/placements', { method: 'POST', body })
}

export function updatePlacement(id, { photo, name }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('name', name)
  return request('/placements/' + encodeURIComponent(id), { method: 'PUT', body })
}

export function deletePlacement(id) {
  return request('/placements/' + encodeURIComponent(id), { method: 'DELETE' })
}

export function fetchUniversities() {
  return request('/nodal-universities')
}

export function addUniversity({ photo, name }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('name', name)
  return request('/nodal-universities', { method: 'POST', body })
}

export function updateUniversity(id, { photo, name }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('name', name)
  return request(`/nodal-universities/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deleteUniversity(id) {
  return request(`/nodal-universities/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchNews() {
  return request('/news')
}

export function fetchNewsBySlug(slug) {
  return request(`/news/${encodeURIComponent(slug)}`)
}

export function addNews({ photo, title, summary, content }) {
  const body = new FormData()
  body.append('photo', photo)
  body.append('title', title)
  body.append('summary', summary)
  body.append('content', content)
  return request('/news', { method: 'POST', body })
}

export function updateNews(id, { photo, title, summary, content }) {
  const body = new FormData()
  if (photo) body.append('photo', photo)
  body.append('title', title)
  body.append('summary', summary)
  body.append('content', content)
  return request(`/news/${encodeURIComponent(id)}`, { method: 'PUT', body })
}

export function deleteNews(id) {
  return request(`/news/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function fetchInitiative(slug) {
  return request(`/initiatives/${encodeURIComponent(slug)}`)
}

export function uploadInitiativeFramework(slug, photo) {
  const body = new FormData()
  body.append('photo', photo)
  return request(`/initiatives/${encodeURIComponent(slug)}/framework`, { method: 'POST', body })
}

export function deleteInitiativeFramework(slug) {
  return request(`/initiatives/${encodeURIComponent(slug)}/framework`, { method: 'DELETE' })
}

export function addInitiativeProgram(slug, name) {
  return request(`/initiatives/${encodeURIComponent(slug)}/programs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

export function updateInitiativeProgram(slug, programId, name) {
  return request(`/initiatives/${encodeURIComponent(slug)}/programs/${encodeURIComponent(programId)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
}

export function deleteInitiativeProgram(slug, programId) {
  return request(
    `/initiatives/${encodeURIComponent(slug)}/programs/${encodeURIComponent(programId)}`,
    { method: 'DELETE' },
  )
}

export function fetchInstituteProfiles() {
  return request('/institute-profile').then((data) => data.profiles || [])
}

export const INSTITUTE_ACCOUNT_EXISTS_MESSAGE =
  'An account is already registered for this institute. Please sign in instead.'

export function checkInstituteAccountExists(instituteId) {
  const query = new URLSearchParams()
  if (instituteId) query.set('instituteId', instituteId)
  return request(`/approvals/institute-account-exists?${query.toString()}`)
}

export function isInstituteAccountExistsError(error) {
  const message = String(error?.message || '')
  return (
    message === INSTITUTE_ACCOUNT_EXISTS_MESSAGE ||
    message.includes(INSTITUTE_ACCOUNT_EXISTS_MESSAGE)
  )
}

export function fetchInstitutes() {
  return request('/institutes').then((data) => data.institutes || [])
}

export function addInstitute(instituteName) {
  return request('/institutes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instituteName }),
  }).then((data) => data.institute || null)
}

export function updateInstitute(id, instituteName) {
  return request(`/institutes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ instituteName }),
  }).then((data) => data.institute || null)
}

export function deleteInstitute(id) {
  return request(`/institutes/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

function appendInstituteProfileFields(body, values) {
  if (values.logo && typeof values.logo !== 'string') body.append('photo', values.logo)
  const fields = [
    'instituteId',
    'accountInstituteId',
    'accountEmail',
    'instituteName',
    'instituteType',
    'instituteCode',
    'establishedYear',
    'affiliatedUniversityBoard',
    'location',
    'departments',
    'coursesOffered',
  ]
  fields.forEach((field) => body.append(field, values[field] || ''))
}

export function addInstituteProfile(values) {
  const body = new FormData()
  appendInstituteProfileFields(body, values)
  return request('/institute-profile', { method: 'POST', body }).then(
    (data) => data.profile || null,
  )
}

export function updateInstituteProfile(id, values) {
  const body = new FormData()
  appendInstituteProfileFields(body, values)
  return request(`/institute-profile/${encodeURIComponent(id)}`, { method: 'PUT', body }).then(
    (data) => data.profile || null,
  )
}

export function deleteInstituteProfileLogo(id) {
  return request(`/institute-profile/${encodeURIComponent(id)}/logo`, { method: 'DELETE' }).then(
    (data) => data.profile || null,
  )
}

export function deleteInstituteProfile(id) {
  return request(`/institute-profile/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export function loadProfileFromDb(accountId) {
  if (!accountId) return Promise.resolve(null)
  return getFirebaseAuthToken().then((authToken) =>
    request(`/profiles/${encodeURIComponent(accountId)}`, { authToken, timeoutMs: 8000 }).then(
      (data) => data.profile || null,
    ),
  )
}

export function saveProfileToDb(accountId, profile) {
  if (!accountId) return Promise.resolve(null)
  const save = () =>
    getFirebaseAuthToken().then((authToken) =>
      request(`/profiles/${encodeURIComponent(accountId)}`, {
        method: 'PUT',
        authToken,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ profile }),
        timeoutMs: 30000,
      }).then((data) => data.profile || null),
    )
  // A slow connection can drop the first try. Retry once before giving up.
  return save().catch((error) => {
    const retryable = error?.status === 0 || error?.status === 502 || error?.status === 503 || error?.status === 504
    if (!retryable) throw error
    return save()
  })
}

export function saveProfileRoleToDb(accountId, role) {
  if (!accountId || !role) return Promise.resolve(null)
  return getFirebaseAuthToken().then((authToken) =>
    request(`/profiles/${encodeURIComponent(accountId)}/role`, {
      method: 'PUT',
      authToken,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
      timeoutMs: 10000,
    }).then((data) => data.profile || null),
  )
}

function authenticatedRequest(path, options = {}, user = firebaseAuth.currentUser) {
  return getFirebaseAuthToken(user).then((authToken) => request(path, { ...options, authToken }))
}

export function fetchProgrammingQuestion(id, user = firebaseAuth.currentUser) {
  return authenticatedRequest(`/programming-questions/${encodeURIComponent(id)}`, {}, user)
}

export function runProgrammingCode({ language, sourceCode, stdin }, user = firebaseAuth.currentUser) {
  return authenticatedRequest(
    '/programming-questions/run',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language, sourceCode, stdin }),
    },
    user,
  )
}

export function fetchAuthMe(user = firebaseAuth.currentUser) {
  return authenticatedRequest('/v1/auth/me', {}, user)
}

export function fetchServerLearningState(user = firebaseAuth.currentUser) {
  return authenticatedRequest('/v1/learning/enrollments/mine', {}, user)
}

export function fetchServerEnrolledCourseIds(user = firebaseAuth.currentUser) {
  return fetchServerLearningState(user).then((data) => data.enrolledCourseIds || [])
}

export function enrollCourseOnServer(courseId, user = firebaseAuth.currentUser) {
  return authenticatedRequest(
    '/v1/learning/enrollments',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId }),
    },
    user,
  )
}

const COURSE_DETAIL_CACHE_TTL = 2 * 60 * 1000
const courseDetailCache = new Map()
const courseDetailRequests = new Map()

export function fetchLearningCourse(courseId, user = firebaseAuth.currentUser) {
  const key = String(courseId)
  const cached = courseDetailCache.get(key)
  if (cached && Date.now() - cached.at < COURSE_DETAIL_CACHE_TTL) {
    return Promise.resolve(cached.course)
  }
  if (courseDetailRequests.has(key)) return courseDetailRequests.get(key)

  const pending = request(`/courses/${encodeURIComponent(courseId)}`)
    .then((data) => {
      const course = data.course || null
      if (course) courseDetailCache.set(key, { course, at: Date.now() })
      return course
    })
    .finally(() => courseDetailRequests.delete(key))

  courseDetailRequests.set(key, pending)
  return pending
}

export function fetchLearningProgress(courseId, user = firebaseAuth.currentUser) {
  return authenticatedRequest(`/v1/learning/progress/${encodeURIComponent(courseId)}`, {}, user)
}

export function saveLearningProgress(courseId, completedChapters, user = firebaseAuth.currentUser, completedSections = null) {
  const payload = { completedChapters }
  if (completedSections && typeof completedSections === 'object') {
    payload.completedSections = completedSections
  }
  return authenticatedRequest(
    `/v1/learning/progress/${encodeURIComponent(courseId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      successMessage: 'Marked as completed.',
    },
    user,
  )
}

export function submitQuizAttempt(courseId, chapterIndex, answers, user = firebaseAuth.currentUser, quizId = '') {
  return authenticatedRequest(
    `/v1/learning/assessments/${encodeURIComponent(courseId)}/submit`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chapterIndex, answers, quizId }),
      successMessage: 'Quiz submitted successfully.',
    },
    user,
  )
}

export function runCodePractice({ courseId, questionId, language, code, stdin }, user = firebaseAuth.currentUser) {
  return authenticatedRequest(
    '/v1/learning/code-practice/run',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId, questionId, language, code, stdin }),
      skipSuccessToast: true,
    },
    user,
  )
}

export function submitCodePractice({ courseId, questionId, language, code }, user = firebaseAuth.currentUser) {
  return authenticatedRequest(
    '/v1/learning/code-practice/submit',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId, questionId, language, code }),
      successMessage: 'Code submitted successfully.',
    },
    user,
  )
}

export function fetchCodePracticeSubmissions(courseId, questionId, user = firebaseAuth.currentUser) {
  return authenticatedRequest(
    `/v1/learning/code-practice/submissions?courseId=${encodeURIComponent(courseId)}&questionId=${encodeURIComponent(questionId)}`,
    {},
    user,
  )
}

export function fetchServerCertificate(courseId, user = firebaseAuth.currentUser) {
  return authenticatedRequest(`/v1/certificates/${encodeURIComponent(courseId)}`, {}, user).then(
    (data) => data.certificate || null,
  )
}

export function fetchServerCertificates(user = firebaseAuth.currentUser) {
  return authenticatedRequest('/v1/certificates/mine', {}, user).then(
    (data) => (Array.isArray(data.certificates) ? data.certificates : []),
  )
}

export function issueServerCertificate(courseId, user = firebaseAuth.currentUser, completedChapters = null) {
  const options = { method: 'POST', skipSuccessToast: true }
  if (Array.isArray(completedChapters)) {
    options.headers = { 'Content-Type': 'application/json' }
    options.body = JSON.stringify({ completedChapters })
  }
  return authenticatedRequest(
    `/v1/certificates/${encodeURIComponent(courseId)}/issue`,
    options,
    user,
  ).then((data) => data.certificate || null)
}

export function verifyCertificateNumber(certificateNumber) {
  return request(`/v1/certificates/verify/${encodeURIComponent(certificateNumber)}`)
}

export function fetchDocuments(instituteId) {
  if (!instituteId) return Promise.resolve([])
  return request(`/documents?instituteId=${encodeURIComponent(instituteId)}`).then(
    (data) => data.documents || [],
  )
}

export function uploadDocument({ instituteId, instituteName, title, file }) {
  const body = new FormData()
  body.append('instituteId', instituteId || '')
  body.append('instituteName', instituteName || '')
  body.append('title', title || '')
  body.append('file', file)
  return request('/documents', { method: 'POST', body, timeoutMs: 60000 }).then(
    (data) => data.document || null,
  )
}

export function documentRequestUrl(fileUrl) {
  const url = String(fileUrl || '').trim()
  if (!url) throw new Error('Document is not available.')

  if (/^https?:\/\//i.test(url)) {
    const apiOrigin = /^https?:\/\//i.test(API_BASE)
      ? new URL(API_BASE).origin
      : typeof window === 'undefined'
        ? ''
        : window.location.origin
    let parsed
    try {
      parsed = new URL(url)
    } catch {
      throw new Error('Document is not available.')
    }
    if (!apiOrigin || parsed.origin !== apiOrigin) throw new Error('Document is not available.')
    return url
  }

  const base = API_BASE.replace(/\/+$/, '')
  if (url.startsWith('/api/')) return `${base}${url.slice(4)}`
  if (url.startsWith('/')) return `${base}${url}`
  return `${base}/documents/${encodeURIComponent(url)}`
}

export async function fetchDocumentBlob(record, options = {}) {
  let token = null
  if (!token) {
    try {
      token = await getFirebaseAuthToken(options.user)
    } catch {
      token = null
    }
  }
  const response = await fetch(documentRequestUrl(record?.fileUrl), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    cache: 'no-store',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || `Request failed (${response.status})`)
  }

  const contentType = String(response.headers?.get?.('content-type') || '')
  if (!/application\/pdf/i.test(contentType)) throw new Error('Document could not be opened.')
  return response.blob()
}

export async function openDocumentFile(record, options = {}) {
  const fileName = String(record?.fileName || record?.title || 'document').replace(/[^a-zA-Z0-9._-]+/g, '_')
  const downloadName = /\.pdf$/i.test(fileName) ? fileName : `${fileName}.pdf`

  if (options.view) {
    const opened = window.open('', '_blank')
    if (opened) {
      opened.document.open()
      opened.document.write(
        '<!doctype html><html><head><meta charset="utf-8"><title>Loading document</title><style>body{margin:0;display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui,sans-serif;background:#f8fafc;color:#334155}.loader{display:flex;flex-direction:column;align-items:center;gap:16px}.spinner{width:40px;height:40px;border:4px solid #cbd5e1;border-top-color:#2563eb;border-radius:50%;animation:spin 1s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}</style></head><body><div class="loader"><div class="spinner"></div><div>Loading document…</div></div></body></html>',
      )
      opened.document.close()
    }
    try {
      const blob = await fetchDocumentBlob(record, options)
      const objectUrl = URL.createObjectURL(blob)
      if (opened) {
        opened.location.replace(objectUrl)
      } else {
        window.location.assign(objectUrl)
      }
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
    } catch (error) {
      if (opened) opened.close()
      showToast(error?.message || 'Could not open document.', 'error')
      throw error
    }
    return
  }

  const blob = await fetchDocumentBlob(record, options)
  const objectUrl = URL.createObjectURL(blob)
  const link = window.document.createElement('a')
  link.href = objectUrl
  link.download = downloadName
  window.document.body.appendChild(link)
  link.click()
  link.remove()
  showToast('Downloaded successfully.', 'success')

  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000)
}





