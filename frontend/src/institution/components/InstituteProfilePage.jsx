import { useEffect, useRef, useState } from 'react'
import defaultProfileImage from '../assets/default-profile.svg'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'
import { saveMyInstituteProfile } from '../lib/executiveTeam.js'

const MAX_LOGO_BYTES = 200 * 1024
const ALLOWED_LOGO_TYPES = new Set(['image/jpeg', 'image/png'])
const LOGO_FORMAT_ERROR =
  'Please add the logo in JPG, JPEG or PNG format only. The image must be below 200 KB.'

const profileFieldDefs = [
  { name: 'instituteType', label: 'Institute Type', placeholder: 'e.g. Engineering College' },
  { name: 'instituteCode', label: 'Institute Code', placeholder: 'Enter institute code' },
  { name: 'establishedYear', label: 'Established Year', placeholder: 'e.g. 1998' },
  {
    name: 'affiliatedUniversityBoard',
    label: 'Affiliated University / Board',
    placeholder: 'Enter affiliated university or board',
  },
  { name: 'location', label: 'Location', placeholder: 'City, State' },
  { name: 'departments', label: 'Departments', placeholder: 'e.g. Computer, Mechanical' },
  { name: 'coursesOffered', label: 'Courses Offered', placeholder: 'e.g. Diploma, Degree' },
]

function toDraft(profile) {
  const draft = {}
  profileFieldDefs.forEach(({ name }) => {
    draft[name] = profile?.[name] || ''
  })
  draft.instituteName = profile?.instituteName || ''
  return draft
}

export default function InstituteProfilePage({
  user,
  instituteProfile,
  loading,
  error,
  onSaved,
}) {
  const fileInputRef = useRef(null)
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [draft, setDraft] = useState(() => toDraft(instituteProfile))
  const [logo, setLogo] = useState(null)
  const [logoPreview, setLogoPreview] = useState(instituteProfile?.logoUrl || '')
  const [logoErrorPopup, setLogoErrorPopup] = useState('')

  useEffect(() => {
    if (!isEditing) {
      setDraft(toDraft(instituteProfile))
      setLogo(null)
      setLogoPreview(instituteProfile?.logoUrl || '')
    }
  }, [instituteProfile, isEditing])

  useEffect(() => {
    return () => {
      if (logoPreview.startsWith('blob:')) URL.revokeObjectURL(logoPreview)
    }
  }, [logoPreview])

  function updateField(field, value) {
    if (!isEditing) return
    setMessage('')
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function handleLogoChange(event) {
    if (!isEditing) return

    const file = event.target.files?.[0]
    if (!file) return

    setMessage('')
    if (!ALLOWED_LOGO_TYPES.has(String(file.type || '').toLowerCase()) || file.size > MAX_LOGO_BYTES) {
      setLogoErrorPopup(LOGO_FORMAT_ERROR)
      event.target.value = ''
      setLogo(null)
      setLogoPreview(instituteProfile?.logoUrl || '')
      return
    }

    setLogo(file)
    setLogoPreview(URL.createObjectURL(file))
    event.target.value = ''
  }

  async function handleSave() {
    const year = draft.establishedYear.trim()
    const currentYear = new Date().getFullYear()

    if (!/^\d{4}$/.test(year) || Number(year) < 1800 || Number(year) > currentYear) {
      setMessage(`Please enter a valid established year between 1800 and ${currentYear}.`)
      return
    }

    setSaving(true)
    setMessage('')
    try {
      const saved = await saveMyInstituteProfile({ ...draft, establishedYear: year, logo }, user)
      onSaved?.(saved)
      setLogo(null)
      setIsEditing(false)
      setMessage('Institute profile saved successfully.')
    } catch (saveError) {
      setMessage(saveError?.message || 'Could not save your institute profile.')
    } finally {
      setSaving(false)
    }
  }

  function handleEditToggle() {
    if (isEditing) {
      handleSave()
      return
    }
    setDraft(toDraft(instituteProfile))
    setMessage('')
    setIsEditing(true)
  }

  const displayedLogo = (isEditing ? logoPreview : instituteProfile?.logoUrl) || defaultProfileImage
  const instituteSteps = [
    Boolean(instituteProfile?.logoUrl || logoPreview),
    Boolean(instituteProfile?.instituteName),
    Boolean(instituteProfile?.instituteType),
    Boolean(instituteProfile?.instituteCode),
    Boolean(instituteProfile?.establishedYear),
    Boolean(instituteProfile?.affiliatedUniversityBoard),
    Boolean(instituteProfile?.location),
    Boolean(instituteProfile?.departments),
    Boolean(instituteProfile?.coursesOffered),
  ]
  const completion = Math.round(
    (instituteSteps.filter(Boolean).length / instituteSteps.length) * 100,
  )

  return (
    <section className="student-page-card profile-page">
      {loading ? (
        <LoadingSpinner label="Loading institute profile..." />
      ) : error ? (
        <p className="contact-form__error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <div className="profile-page__header">
            <div className="profile-page__heading">
              <h2>Institute Profile</h2>
              <p>Complete your institute profile so your academy record is ready and up to date.</p>
            </div>
            <div className="profile-page__header-actions">
              <button className="profile-edit-button" type="button" onClick={handleEditToggle} disabled={saving || loading}>
                {isEditing ? (saving ? 'Saving...' : 'Save Changes') : 'Edit Profile'}
              </button>
              {message && <p className="profile-save-message">{message}</p>}
            </div>
          </div>

          {completion < 100 && (
            <p className="contact-form__error" role="alert">
              Please complete your institute profile to 100% to access the dashboard. ({completion}% complete)
            </p>
          )}

          <div className="profile-editor">
            <div className="profile-editor__photo">
              <div className="profile-editor__photo-frame">
                <img
                  src={displayedLogo}
                  alt="Institute logo preview"
                  onError={(event) => {
                    event.currentTarget.onerror = null
                    event.currentTarget.src = defaultProfileImage
                  }}
                />
                {isEditing && !logoPreview && (
                  <button
                    className="profile-editor__select"
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!isEditing}
                  >
                    <span aria-hidden="true">+</span>
                    Select
                  </button>
                )}
              </div>
              <p className="profile-editor__caption">Institute Logo</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleLogoChange}
                disabled={!isEditing}
                hidden
              />
              {logoPreview && (
                <div className="profile-editor__photo-actions">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={!isEditing}
                  >
                    Change Logo
                  </button>
                </div>
              )}
              <p className="profile-editor__error">PNG, JPG or JPEG up to 200 KB.</p>
            </div>

            <div className="profile-editor__fields">
              <label className="profile-field">
                <span>Institute Name</span>
                <input type="text" value={instituteProfile?.instituteName || '—'} disabled />
              </label>
              <label className="profile-field">
                <span>Institute ID</span>
                <input type="text" value={instituteProfile?.instituteId || '—'} disabled />
              </label>
              <label className="profile-field">
                <span>Contact Person</span>
                <input type="text" value={instituteProfile?.accountName || '—'} disabled />
              </label>
              <label className="profile-field">
                <span>Email Address</span>
                <input type="email" value={instituteProfile?.accountEmail || user?.email || ''} disabled />
              </label>
              {profileFieldDefs.map(({ name, label, placeholder }) => (
                <label className="profile-field" key={name}>
                  <span>{label}</span>
                  <input
                    type="text"
                    value={draft[name] || ''}
                    placeholder={placeholder}
                    onChange={(event) => updateField(name, event.target.value)}
                    disabled={!isEditing}
                  />
                </label>
              ))}
            </div>
          </div>
        </>
      )}
      {logoErrorPopup && (
        <div
          className="auth-notice"
          role="presentation"
          onClick={() => setLogoErrorPopup('')}
        >
          <div
            className="auth-notice__dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="logo-error-title"
            onClick={(event) => event.stopPropagation()}
          >
            <span className="auth-notice__icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v5" />
                <path d="M12 16h.01" />
              </svg>
            </span>
            <h2 id="logo-error-title">Invalid logo</h2>
            <p>{logoErrorPopup}</p>
            <button
              type="button"
              className="contact-submit auth-submit"
              onClick={() => setLogoErrorPopup('')}
              autoFocus
            >
              OK
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
