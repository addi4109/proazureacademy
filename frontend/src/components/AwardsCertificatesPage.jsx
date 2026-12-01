import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import { fetchAwards } from '../lib/executiveTeam.js'

export default function AwardsCertificatesPage() {
  const [awards, setAwards] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    fetchAwards()
      .then((data) => {
        if (active) setAwards(data.awards || [])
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
    <main className="awards-page">
      <AboutHero title="Awards & Certificates" label="Awards & Certificates" />
      <section className="awards-content">
        <div className="awards-inner">
          <div className="awards-heading">
            <h1>Awards &amp; Certificates</h1>
            <p>Recognition and certifications earned by ProAzure Academy.</p>
          </div>

          {loading ? (
            <div className="awards-empty" role="status">
              <h2>Loading awards and certificates...</h2>
            </div>
          ) : error ? (
            <div className="awards-empty" role="alert">
              <h2>Could not load awards and certificates</h2>
              <p>{error}</p>
            </div>
          ) : awards.length === 0 ? (
            <div className="awards-empty" role="status">
              <h2>No awards or certificates added yet</h2>
              <p>
                Awards and certificate details will appear here once they are available.
              </p>
            </div>
          ) : (
            <div className="awards-grid">
              {awards.map((award) => (
                <article className="award-card" key={award.id}>
                  <div className="award-card__media">
                    <img src={award.imageUrl} alt={award.title} />
                  </div>
                  <div className="award-card__body">
                    <h2>{award.title}</h2>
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
