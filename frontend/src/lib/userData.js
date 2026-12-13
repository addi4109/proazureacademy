import { firebaseAuth } from './firebase.js'

const PROFILE_KEY = 'proazure-user-profile'
const USER_TAB_KEY = 'proazure-user-active-tab'

export const COURSE_PROGRESS_KEY = 'proazure-course-progress'
export const QUIZ_RESULTS_KEY = 'proazure-quiz-results'
export const QUIZ_PROGRESS_KEY = 'proazure-quiz-progress'

export function normalizeAccountEmail(email) {
  return String(email || '').trim().toLowerCase()
}

export function getAccountId(user) {
  if (typeof user === 'string') {
    const email = normalizeAccountEmail(user)
    return email ? `email:${email}` : 'guest'
  }

  if (user?.uid) return `uid:${user.uid}`

  const email = normalizeAccountEmail(user?.email)
  return email ? `email:${email}` : 'guest'
}

export function getScopedStorageKey(baseKey, user = firebaseAuth.currentUser) {
  return `${baseKey}:${getAccountId(user)}`
}

export function loadJson(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

export function saveJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return undefined
  }
}

export function getUserTab(baseKey, user = firebaseAuth.currentUser, fallback = 'dashboard') {
  const key = getScopedStorageKey(baseKey, user)
  const stored = window.localStorage.getItem(key)
  return stored || fallback
}

export function saveUserTab(baseKey, tab, user = firebaseAuth.currentUser) {
  try {
    window.localStorage.setItem(getScopedStorageKey(baseKey, user), tab)
  } catch {
    return undefined
  }
}

export function getTabFromUrl(validTabs = []) {
  try {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return validTabs.includes(tab) ? tab : ''
  } catch {
    return ''
  }
}

export function setTabInUrl(tab, defaultTab = 'dashboard') {
  try {
    const url = new URL(window.location.href)
    if (tab && tab !== defaultTab) url.searchParams.set('tab', tab)
    else url.searchParams.delete('tab')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  } catch {
    return undefined
  }
}

export function loadUserProfile(user = firebaseAuth.currentUser) {
  const stored = loadJson(getScopedStorageKey(PROFILE_KEY, user), null) || {}

  return {
    name: stored.name || '',
    phone: stored.phone || '',
    location: stored.location || '',
    bio: stored.bio || '',
    options: Array.isArray(stored.options) ? stored.options : [],
    image: stored.image || '',
    email: stored.email || '',
    instituteId: stored.instituteId || '',
    instituteName: stored.instituteName || '',
    accountExpiryAt: stored.accountExpiryAt || '',
  }
}

export function saveUserProfile(profile, user = firebaseAuth.currentUser) {
  saveJson(getScopedStorageKey(PROFILE_KEY, user), profile)
}

export function loadUserActiveTab(user = firebaseAuth.currentUser, fallback = 'dashboard') {
  return getUserTab(USER_TAB_KEY, user, fallback)
}

export function saveUserActiveTab(tab, user = firebaseAuth.currentUser) {
  saveUserTab(USER_TAB_KEY, tab, user)
}

const PROFILE_PROMPT_KEY = 'proazure-profile-prompt-shown'

export function hasShownProfilePrompt(user = firebaseAuth.currentUser) {
  try {
    return window.localStorage.getItem(getScopedStorageKey(PROFILE_PROMPT_KEY, user)) === '1'
  } catch {
    return false
  }
}

export function markProfilePromptShown(user = firebaseAuth.currentUser) {
  try {
    window.localStorage.setItem(getScopedStorageKey(PROFILE_PROMPT_KEY, user), '1')
  } catch {
    return undefined
  }
}
