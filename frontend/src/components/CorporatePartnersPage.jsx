import AboutHero from './AboutHero.jsx'
import { fetchPartners } from '../lib/executiveTeam.js'
import { useCachedFetch } from '../lib/useCachedFetch.js'

export default function CorporatePartnersPage() {
  const { data, loading, error } = useCachedFetch('public:partners', fetchPartners)
  const partners = data?.partners || []

  return (
    <main className="partners-page">
      <AboutHero title="Technology Ecosystem" label="Technology Ecosystem" />
      <section className="partners-content">
        <div className="partners-content__inner">
          <div className="partners-content__heading" data-reveal>
            <h1>Technology Ecosystem</h1>
            <p>Technology organizations whose platforms and technologies are relevant to our learning and skill-development domains.</p>
          </div>

          {loading ? (
            <div className="partners-empty" role="status">
              <h2>Loading technology ecosystem...</h2>
            </div>
          ) : error ? (
            <div className="partners-empty" role="alert">
              <h2>Could not load technology ecosystem</h2>
              <p>{error}</p>
            </div>
          ) : partners.length === 0 ? (
            <div className="partners-empty" role="status">
              <h2>No technology partners added yet</h2>
              <p>Partner logos and names will appear here once they are available.</p>
            </div>
          ) : (
            <div className="partners-grid">
              {partners.map((partner) => (
                <article className="partner-card" key={partner.id}>
                  <img
                    className="partner-card__image"
                    src={partner.imageUrl}
                    alt={partner.name}
                  />
                  <div className="partner-card__body">
                    <h2 className="partner-card__name">{partner.name}</h2>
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
