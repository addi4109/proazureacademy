import AboutHero from './AboutHero.jsx'
import { fetchAwards } from '../lib/executiveTeam.js'
import { useCachedFetch } from '../lib/useCachedFetch.js'

export default function AwardsCertificatesPage() {
  const { data, loading, error } = useCachedFetch('public:awards', fetchAwards)
  const awards = data?.awards || []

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
