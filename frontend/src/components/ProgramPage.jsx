import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import { fetchInitiative } from '../lib/executiveTeam.js'

export default function ProgramPage({ area }) {
  const [initiative, setInitiative] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setInitiative(null)

    fetchInitiative(area.slug)
      .then((data) => {
        if (active) setInitiative(data.initiative)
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
  }, [area.slug])

  return (
    <main className="program-page">
      <AboutHero title={area.title} label={area.title} />
      <section className="program-detail">
        <div className="program-detail__inner">
          <div className="program-detail__media">
            <img src={area.image} alt={area.title} />
          </div>
          <div className="program-detail__copy">
            <span className="program-detail__eyebrow">Our Focus Area</span>
            <h2>{area.title}</h2>
            <p>{area.detail}</p>
          </div>
        </div>
      </section>
      <section className="program-framework">
        <div className="program-framework__inner">
          <h2>ProAzure Academy {area.title} Framework</h2>
          {initiative?.frameworkImageUrl ? (
            <img
              className="program-framework__image"
              src={initiative.frameworkImageUrl}
              alt={`${area.title} framework`}
            />
          ) : (
            <div
              className="program-framework__placeholder"
              role="img"
              aria-label={`${area.title} framework image coming soon`}
            >
              <span>Image Placeholder</span>
              <p>{loading ? 'Loading framework image...' : 'Coming Soon'}</p>
            </div>
          )}
        </div>
      </section>
      <section className="program-table-section">
        <div className="program-table-section__inner">
          <div className="program-detail__list-heading">
            <h2>List of {area.title} Programs</h2>
          </div>
          <div className="program-table">
            <table>
              <thead>
                <tr>
                  <th>Sr.No</th>
                  <th>Program Name</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={3}>
                      <div className="program-table__empty" role="status">
                        <strong>Loading programs...</strong>
                      </div>
                    </td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={3}>
                      <div className="program-table__empty" role="alert">
                        <strong>Could not load programs</strong>
                        <span>{error}</span>
                      </div>
                    </td>
                  </tr>
                ) : initiative?.programs?.length ? (
                  initiative.programs.map((program, index) => (
                    <tr key={program.id}>
                      <td>{index + 1}</td>
                      <td>{program.name}</td>
                      <td>&mdash;</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={3}>
                      <div className="program-table__empty" role="status">
                        <strong>No programs added yet</strong>
                        <span>Program details will appear here once they are available.</span>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </main>
  )
}
