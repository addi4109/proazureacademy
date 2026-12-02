import { useEffect, useRef, useState } from 'react'
import defaultProfileImage from '../assets/default-profile.svg'
import { saveMyInstituteProfile } from '../lib/executiveTeam.js'

const MAX_LOGO_BYTES = 8 * 1024 * 1024

const profileFieldDefs = [
  { name: 'instituteType', label: 'Institute Type', placeholder: 'e.g. Engineering College' },
  { name: 'registrationNumber', label: 'Registration Number', placeholder: 'Enter registration number' },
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
    setMessage('')
    setDraft((current) => ({ ...current, [field]: value }))
  }

  function handleLogoChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setMessage('')
    if (!file.type.startsWith('image/')) {
      setMessage('Please choose an image file for the logo.')
      event.target.value = ''
      return
    }

    if (file.size > MAX_LOGO_BYTES) {
      setMessage('Please choose a logo smaller than 8 MB.')
      event.target.value = ''
      return
    }

    setLogo(file)
    setLogoPreview(URL.createObjectURL(file))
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

  const readOnlyFields = [
    { label: 'Institute ID', value: instituteProfile?.instituteId },
    { label: 'Contact Person', value: instituteProfile?.accountName },
    { label: 'Email', value: instituteProfile?.accountEmail || user?.email },
  ]

  const details = [
    ...readOnlyFields,
    ...profileFieldDefs.map(({ name, label }) => ({
      label,
      value: instituteProfile?.[name],
    })),
  ].filter((field) => isEditing || field.value)

  return (
    <section className="student-page-card profile-page">
      <div className="profile-page__header">
        <div className="profile-page__heading">
          <h2>Institute Profile</h2>
          <p>Manage your institution's identity, contact details, and academic information.</p>
        </div>
        <div className="profile-page__header-actions">
          <button
            className="profile-edit-button"
            type="button"
            onClick={handleEditToggle}
            disabled={saving || loading}
          >
            {isEditing ? (saving ? 'Saving...' : 'Save Changes') : 'Edit Profile'}
          </button>
          {message && (
            <p className="profile-save-message" role={message.includes('successfully') ? 'status' : 'alert'}>
              {message}
            </p>
          )}
        </div>
      </div>

      {loading ? (
        <p className="institute-students__empty">Loading institute profile...</p>
      ) : error ? (
        <p className="contact-form__error" role="alert">
          {error}
        </p>
      ) : (
        <>
          <div className="institute-profile-view__header">
            <img
              className="institute-profile-view__logo"
              src={(isEditing ? logoPreview : instituteProfile?.logoUrl) || defaultProfileImage}
              alt="Institute logo"
            />
            <div>
              <h2>{instituteProfile?.instituteName || 'Institute Profile'}</h2>
              {instituteProfile?.instituteType && (
                <p className="student-profile-card__role">{instituteProfile.instituteType}</p>
              )}
              <p className="student-profile-card__email">
                {instituteProfile?.accountEmail || user?.email}
              </p>
            </div>
          </div>

          {isEditing ? (
            <div className="institute-profile-editor">
              <div className="profile-editor__photo">
                <div className="profile-editor__photo-frame">
                  <img src={logoPreview || defaultProfileImage} alt="Institute logo preview" />
                </div>
                <p className="profile-editor__caption">Institute Logo</p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  hidden
                />
                <div className="profile-editor__photo-actions">
                  <button type="button" onClick={() => fileInputRef.current?.click()}>
                    Change Logo
                  </button>
                </div>
                <p className="profile-editor__error">PNG, JPG or WEBP up to 8 MB.</p>
              </div>

              <div className="profile-editor__fields">
                {profileFieldDefs.map(({ name, label, placeholder }) => (
                  <label className="profile-field" key={name}>
                    <span>{label}</span>
                    <input
                      type="text"
                      value={draft[name] || ''}
                      placeholder={placeholder}
                      onChange={(event) => updateField(name, event.target.value)}
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : details.length ? (
            <dl className="institute-profile-view__details">
              {details.map(({ label, value }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="institute-students__empty">
              No profile details yet. Use Edit Profile to add them.
            </p>
          )}
        </>
      )}
    </section>
  )
}
