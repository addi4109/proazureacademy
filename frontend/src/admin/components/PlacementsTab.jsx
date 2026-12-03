import { useEffect, useRef, useState } from 'react'
import {
  addPlacement,
  deletePlacement,
  fetchPlacements,
  updatePlacement,
} from '../lib/executiveTeam.js'
import LoadingSpinner from '../../components/LoadingSpinner.jsx'

export default function PlacementsTab() {
  const [placements, setPlacements] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [photo, setPhoto] = useState(null)
  const [preview, setPreview] = useState('')
  const [editing, setEditing] = useState(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const formRef = useRef(null)
  const fileInputRef = useRef(null)

  useEffect(() => {
    let active = true
    fetchPlacements()
      .then((data) => {
        if (active) setPlacements(data.placements || [])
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

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) {
      setPhoto(null)
      setPreview(editing?.imageUrl || '')
      return
    }
    setPhoto(file)
    const reader = new FileReader()
    reader.onload = () => setPreview(reader.result)
    reader.readAsDataURL(file)
  }

  function handleEdit(placement) {
    setEditing(placement)
    setPhoto(null)
    setPreview(placement.imageUrl)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleCancelEdit() {
    setEditing(null)
    setPhoto(null)
    setPreview('')
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const name = String(data.get('name') || '').trim()

    if (!photo && !editing) {
      setError('Please choose a logo.')
      return
    }
    if (!name) {
      setError('Company name is required.')
      return
    }

    setError('')
    setSuccess('')
    setSaving(true)
    try {
      const result = editing
        ? await updatePlacement(editing.id, { photo, name })
        : await addPlacement({ photo, name })
      setPlacements((current) =>
        editing
          ? current.map((item) => (item.id === editing.id ? result.placement : item))
          : [...current, result.placement],
      )
      setEditing(null)
      setPhoto(null)
      setPreview('')
      if (fileInputRef.current) fileInputRef.current.value = ''
      setSuccess(`${name} was ${editing ? 'updated' : 'added'} successfully.`)
    } catch (submitError) {
      setError(submitError.message || `Could not ${editing ? 'update' : 'add'} this placement.`)
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(placement) {
    if (!window.confirm(`Delete ${placement.name}?`)) return
    setError('')
    setSuccess('')
    try {
      await deletePlacement(placement.id)
      setPlacements((current) => current.filter((item) => item.id !== placement.id))
      if (editing?.id === placement.id) handleCancelEdit()
      setSuccess(`${placement.name} was removed.`)
    } catch (deleteError) {
      setError(deleteError.message || 'Could not remove this placement.')
    }
  }

  return (
    <section className="admin-panel">
      <div className="admin-panel__header">
        <div>
          <h2>Placements</h2>
          <p>Add, review and remove company logos shown in the Placements section.</p>
        </div>
      </div>

      <div className="admin-team-layout">
        <form
          key={editing?.id || 'new'}
          className="admin-card admin-form admin-id-card admin-id-card--rectangle"
          ref={formRef}
          onSubmit={handleSubmit}
        >
          <h3>{editing ? 'Edit Placement' : 'Add Placement'}</h3>
          <div className="admin-field">
            <label className="admin-id-card__photo" htmlFor="admin-placement-photo">
              {preview ? (
                <img src={preview} alt="Selected logo preview" />
              ) : (
                <span className="admin-id-card__photo-empty">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <circle cx="9" cy="10" r="2" />
                    <path d="m3 17 5-4 3.5 3 3-2.5L21 18" />
                  </svg>
                  <strong>Choose Logo</strong>
                  <small>{editing ? 'Keep current or choose new' : 'Click to upload a company logo'}</small>
                </span>
              )}
            </label>
            <input
              id="admin-placement-photo"
              className="admin-id-card__file"
              name="photo"
              type="file"
              accept="image/*"
              ref={fileInputRef}
              onChange={handlePhotoChange}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="admin-placement-name">Company Name</label>
            <input
              id="admin-placement-name"
              name="name"
              type="text"
              placeholder="e.g. Acme Technologies"
              defaultValue={editing?.name || ''}
              required
            />
          </div>
          {error && <p className="admin-message admin-message--error">{error}</p>}
          {success && <p className="admin-message admin-message--success">{success}</p>}
          {editing && (
            <button className="admin-button admin-id-card__cancel" type="button" onClick={handleCancelEdit}>
              Cancel Edit
            </button>
          )}
          <button className="admin-button admin-id-card__submit" type="submit" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Update Placement' : 'Add Placement'}
          </button>
        </form>

        <div className="admin-card admin-list">
          <h3>
            Current Placements <span>{placements.length}</span>
          </h3>
          {loading ? (
            <LoadingSpinner label="Loading placements..." compact />
          ) : loadError ? (
            <p className="admin-message admin-message--error">{loadError}</p>
          ) : placements.length === 0 ? (
            <p className="admin-empty">No placements yet. Add one using the form.</p>
          ) : (
            <div className="admin-member-list">
              {placements.map((placement) => (
                <article
                  className={`admin-member-row admin-contain-row${editing?.id === placement.id ? ' admin-member-row--editing' : ''}`}
                  key={placement.id}
                >
                  {placement.imageUrl ? (
                    <img src={placement.imageUrl} alt="" />
                  ) : (
                    <span className="admin-id-card__photo-empty">No logo</span>
                  )}
                  <div>
                    <h4>{placement.name}</h4>
                  </div>
                  <div className="admin-row-actions">
                    <button className="admin-edit" type="button" onClick={() => handleEdit(placement)}>
                      Edit
                    </button>
                    <button className="admin-delete" type="button" onClick={() => handleDelete(placement)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}