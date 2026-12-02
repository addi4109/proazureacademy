import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import ExecutiveAbout from './ExecutiveAbout.jsx'
import { fetchTeamMembers } from '../lib/executiveTeam.js'

export default function ExecutiveTeamPage() {
  const [members, setMembers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedMember, setSelectedMember] = useState(null)

  useEffect(() => {
    let active = true

    fetchTeamMembers()
      .then((data) => {
        if (active) setMembers(data.members || [])
      })
      .catch((requestError) => {
        if (active) setError(requestError.message)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!selectedMember) return undefined

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    function handleKeyDown(event) {
      if (event.key === 'Escape') setSelectedMember(null)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [selectedMember])

  return (
    <main className="executive-team-page">
      <AboutHero title="Executive Team" label="Executive Team" />
      <section className="executive-team-content">
        <div className="executive-team__inner">
          <div className="executive-team__heading" data-reveal>
            <h1>Executive Team</h1>
            <p>The people guiding ProAzure Academy forward.</p>
          </div>

          {loading ? (
            <div className="executive-team__empty" role="status">
              <h2>Loading team members...</h2>
            </div>
          ) : error ? (
            <div className="executive-team__empty" role="alert">
              <h2>Could not load the executive team</h2>
              <p>{error}</p>
            </div>
          ) : members.length === 0 ? (
            <div className="executive-team__empty" role="status">
              <h2>No team members added yet</h2>
              <p>Executive team profiles will appear here once they are available.</p>
            </div>
          ) : (
            <div className="executive-team__grid">
              {members.map((member) => (
                <article
                  className="executive-card"
                  key={member.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`View profile of ${member.name}`}
                  onClick={() => setSelectedMember(member)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      setSelectedMember(member)
                    }
                  }}
                >
                  <div className="executive-card__media">
                    <img src={member.imageUrl} alt={member.name} />
                    <span className="executive-card__view" aria-hidden="true">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="6.5" />
                        <path d="m16 16 4.5 4.5" />
                      </svg>
                    </span>
                  </div>
                  <div className="executive-card__body">
                    <h2>{member.name}</h2>
                    <p>{member.designation}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {selectedMember && (
        <div
          className="executive-modal-backdrop"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) setSelectedMember(null)
          }}
        >
          <div
            className="executive-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="executive-member-title"
          >
            <button
              className="executive-modal__close"
              type="button"
              aria-label="Close profile"
              onClick={() => setSelectedMember(null)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
            <img
              className="executive-modal__photo"
              src={selectedMember.imageUrl}
              alt={selectedMember.name}
            />
            <div className="executive-modal__content">
              <span className="executive-modal__eyebrow">{selectedMember.designation}</span>
              <h2 id="executive-member-title">{selectedMember.name}</h2>
              {selectedMember.about ? (
                <ExecutiveAbout text={selectedMember.about} className="executive-modal__about" />
              ) : (
                <p>
                  Detailed profile information for {selectedMember.name} will be added soon.
                  This section is currently reserved for a short biography and area of expertise.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
