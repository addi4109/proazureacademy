import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import { fetchUniversities } from '../lib/executiveTeam.js'

export default function NodalUniversitiesPage({
  title = 'University Partner',
  description = 'Universities associated with ProAzure Academy.',
}) {
  const [universities, setUniversities] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    fetchUniversities()
      .then((data) => {
        if (active) setUniversities(data.universities || [])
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

  return (
    <main className="nodal-universities-page">
      <AboutHero title={title} label={title} />
      <section className="nodal-universities-content">
        <div className="nodal-universities__inner">
          <div className="nodal-universities__heading">
            <h1>{title}</h1>
            <p>{description}</p>
          </div>

          {loading ? (
            <div className="nodal-universities-empty" role="status">
              <h2>Loading university partners...</h2>
            </div>
          ) : error ? (
            <div className="nodal-universities-empty" role="alert">
              <h2>Could not load university partners</h2>
              <p>{error}</p>
            </div>
          ) : universities.length === 0 ? (
            <div className="nodal-universities-empty" role="status">
              <h2>No university partners added yet</h2>
              <p>University partners will appear here once they are available.</p>
            </div>
          ) : (
            <div className="partners-grid">
              {universities.map((university) => (
                <article className="partner-card" key={university.id}>
                  {university.imageUrl && (
                    <img
                      className="partner-card__image"
                      src={university.imageUrl}
                      alt={university.name}
                    />
                  )}
                  <div className="partner-card__body">
                    <h2 className="partner-card__name">{university.name}</h2>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
