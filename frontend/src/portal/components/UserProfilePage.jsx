import { useEffect, useRef, useState } from 'react'
import defaultProfileImage from '../assets/default-profile.svg'
import { fetchInstituteProfiles, saveProfileToDb } from '../lib/executiveTeam.js'
import { getAccountId, saveUserProfile } from '../../lib/userData.js'

const courseOptions = ['Diploma', 'Degree']

const classOptionsByCourse = {
  Diploma: ['First Year', 'Second Year', 'Third Year'],
  Degree: ['First Year', 'Second Year', 'Third Year', 'Final Year'],
}

function resizeImageFile(file, maxSize = 512) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('read_failed'))
    reader.onload = () => {
      const image = new Image()
      image.onerror = () => reject(new Error('load_failed'))
      image.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
        const width = Math.max(1, Math.round(image.width * scale))
        const height = Math.max(1, Math.round(image.height * scale))
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const context = canvas.getContext('2d')
        if (!context) {
          resolve(String(reader.result || ''))
          return
        }
        context.drawImage(image, 0, 0, width, height)
        const type = file.type === 'image/png' || file.type === 'image/gif' ? 'image/png' : 'image/jpeg'
        resolve(canvas.toDataURL(type, 0.85))
      }
      image.src = String(reader.result || '')
    }
    reader.readAsDataURL(file)
  })
}

const profileOptions = [
  'Teaching & Education',
  'Research & Publications',
  'Entrepreneurship',
  'Digital Skills',
  'Industry Collaboration',
  'Leadership',
  'Program Management',
  'Student Support',
]

export default function UserProfilePage({
  user,
  profile,
  setProfile,
  completion = 0,
  showEditButton = true,
  facultyMode = false,
}) {
  const fileInputRef = useRef(null)
  const [imageError, setImageError] = useState('')
  const [saveMessage, setSaveMessage] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [departmentOptions, setDepartmentOptions] = useState([])

  useEffect(() => {
    if (!facultyMode) {
      setDepartmentOptions([])
      return undefined
    }

    let active = true
    fetchInstituteProfiles()
      .then((profiles) => {
        if (!active) return
        const match = (profiles || []).find((item) => {
          if (profile?.instituteId && item?.instituteId === profile.instituteId) return true
          if (profile?.instituteName && item?.instituteName === profile.instituteName) return true
          return false
        })
        const departments = String(match?.departments || '')
          .split(',')
          .map((item) => item.trim())
          .filter(Boolean)
        setDepartmentOptions(departments)
      })
      .catch(() => {
        if (active) setDepartmentOptions([])
      })

    return () => {
      active = false
    }
  }, [facultyMode, profile?.instituteId, profile?.instituteName])

  function updateField(field, value) {
    if (!isEditing) return
    setSaveMessage('')
    setProfile((current) => ({ ...current, [field]: value }))
  }

  function handleCourseChange(value) {
    if (!isEditing) return
    setSaveMessage('')
    setProfile((current) => {
      const validClasses = classOptionsByCourse[value] || []
      return {
        ...current,
        course: value,
        class: validClasses.includes(current.class) ? current.class : '',
      }
    })
  }

  function toggleOption(option) {
    if (!isEditing) return
    setSaveMessage('')
    setProfile((current) => {
      const options = current.options || []
      return {
        ...current,
        options: options.includes(option)
          ? options.filter((item) => item !== option)
          : [...options, option],
      }
    })
  }

    async function handleImageChange(event) {
    if (!isEditing) return

    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setImageError('Please choose an image file.')
      event.target.value = ''
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageError('Profile image must be smaller than 5 MB.')
      event.target.value = ''
      return
    }

    try {
      // Shrink the image before saving. A large photo makes the profile
      // request too big and the save can fail.
      const image = await resizeImageFile(file)
      setProfile((current) => ({ ...current, image }))
      setImageError('')
      setSaveMessage('')
    } catch {
      setImageError('Could not read the image. Please choose another file.')
    }
    event.target.value = ''
  }

  function handleRemoveImage() {
    if (!isEditing) return

    setProfile((current) => ({ ...current, image: '' }))
    setImageError('')
    setSaveMessage('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleSave() {
    if (!profile.name?.trim()) {
      setSaveMessage('Please enter your full name before saving.')
      return
    }

    setSaving(true)
    setSaveMessage('')
    saveUserProfile(profile, user)

    try {
      await saveProfileToDb(getAccountId(user), profile)
      setSaveMessage('Profile saved successfully.')
      setIsEditing(false)
    } catch (saveError) {
      const details = Array.isArray(saveError?.data?.details)
        ? saveError.data.details.map((item) => item?.message).filter(Boolean).join('; ')
        : ''
      setSaveMessage(
        `Saved locally, but could not sync to the database: ${saveError.message}${details ? ` (${details})` : ''}`,
      )
    } finally {
      setSaving(false)
    }
  }

  function handleEditToggle() {
    if (!isEditing) {
      setSaveMessage('')
      setIsEditing(true)
      return
    }

    handleSave()
  }

  return (
    <section className="student-page-card profile-page">
      <div className="profile-page__header">
        <div className="profile-page__heading">
          <h2>Profile</h2>
          <p>Complete your profile so your academy record is ready and up to date.</p>
        </div>
        <div className="profile-page__header-actions">
          {showEditButton && (
            <button className="profile-edit-button" type="button" onClick={handleEditToggle} disabled={saving}>
              {isEditing ? (saving ? 'Saving...' : 'Save Changes') : 'Edit Profile'}
            </button>
          )}
          {saveMessage && <p className="profile-save-message">{saveMessage}</p>}
        </div>
      </div>

      {completion < 100 && (
        <p className="contact-form__error" role="alert">
          Please complete your profile to 100% to access the dashboard. ({completion}% complete)
        </p>
      )}

      {profile?.accountExpiryAt && (
        <p className="profile-save-message" role="status">
          Account scheduled for automatic deletion on{' '}
          {new Date(profile.accountExpiryAt).toLocaleDateString()}.
        </p>
      )}

      <div className="profile-editor">
        <div className="profile-editor__photo">
          <div className="profile-editor__photo-frame">
            <img
              src={profile.image || defaultProfileImage}
              alt="Profile preview"
              onError={(event) => {
                event.currentTarget.onerror = null
                event.currentTarget.src = defaultProfileImage
              }}
            />
            {isEditing && !profile.image && (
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
          <p className="profile-editor__caption">Profile Photo</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            disabled={!isEditing}
            hidden
          />
          {profile.image && (
            <div className="profile-editor__photo-actions">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={!isEditing}
              >
                Change Image
              </button>
              <button
                className="profile-editor__delete"
                type="button"
                onClick={handleRemoveImage}
                disabled={!isEditing}
              >
                Delete Image
              </button>
            </div>
          )}
          {imageError && <p className="profile-editor__error">{imageError}</p>}
        </div>

        <div className="profile-editor__fields">
          <label className="profile-field">
            <span>Full Name</span>
            <input
              type="text"
              value={profile.name || ''}
              placeholder="Enter your full name"
              onChange={(event) => updateField('name', event.target.value)}
              disabled={!isEditing}
            />
          </label>
          <label className="profile-field">
            <span>Email Address</span>
            <input type="email" value={user?.email || ''} disabled />
          </label>
          <label className="profile-field">
            <span>Institute Name</span>
            <input
              type="text"
              value={profile.instituteName || '—'}
              placeholder="Institute assigned during registration"
              disabled
            />
          </label>
          <label className="profile-field">
            <span>Institute ID</span>
            <input
              type="text"
              value={profile.instituteId || '—'}
              placeholder="Institute ID assigned during registration"
              disabled
            />
          </label>
          <label className="profile-field">
            <span>Phone Number</span>
            <input
              type="tel"
              value={profile.phone || ''}
              placeholder="Enter your phone number"
              onChange={(event) => updateField('phone', event.target.value)}
              disabled={!isEditing}
            />
          </label>
          <label className="profile-field">
            <span>Location</span>
            <input
              type="text"
              value={profile.location || ''}
              placeholder="City, State or Country"
              onChange={(event) => updateField('location', event.target.value)}
              disabled={!isEditing}
            />
          </label>
          <label className="profile-field">
            <span>Course</span>
            <select
              value={profile.course || ''}
              onChange={(event) => handleCourseChange(event.target.value)}
              disabled={!isEditing}
            >
              <option value="">Select course</option>
              {courseOptions.map((course) => (
                <option key={course} value={course}>{course}</option>
              ))}
            </select>
          </label>
          {facultyMode ? (
            <label className="profile-field">
              <span>Department</span>
              <select
                value={profile.department || ''}
                onChange={(event) => updateField('department', event.target.value)}
                disabled={!isEditing}
              >
                <option value="">Select department</option>
                {departmentOptions.map((department) => (
                  <option key={department} value={department}>{department}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className="profile-field">
              <span>Class</span>
              <select
                value={profile.class || ''}
                onChange={(event) => updateField('class', event.target.value)}
                disabled={!isEditing || !profile.course}
              >
                <option value="">Select class</option>
                {(classOptionsByCourse[profile.course] || []).map((studentClass) => (
                  <option key={studentClass} value={studentClass}>{studentClass}</option>
                ))}
              </select>
            </label>
          )}
          <label className="profile-field profile-field--full">
            <span>About You</span>
            <textarea
              rows="3"
              value={profile.bio || ''}
              placeholder="Tell us about your learning goals or experience"
              onChange={(event) => updateField('bio', event.target.value)}
              disabled={!isEditing}
            />
          </label>
        </div>
      </div>

      <div className="profile-options">
        <h3>Choose Your Interests</h3>
        <p>Select all that apply to you.</p>
        <div className="profile-options__grid">
          {profileOptions.map((option) => {
            const selected = (profile.options || []).includes(option)
            return (
              <label
                className={`profile-option${selected ? ' profile-option--selected' : ''}${!isEditing ? ' profile-option--locked' : ''}`}
                key={option}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleOption(option)}
                  disabled={!isEditing}
                />
                <span>{option}</span>
              </label>
            )
          })}
        </div>
      </div>
    </section>
  )
}
