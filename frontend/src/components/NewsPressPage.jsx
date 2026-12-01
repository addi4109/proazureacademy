import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import { fetchNews } from '../lib/executiveTeam.js'

export default function NewsPressPage() {
  const [newsItems, setNewsItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    fetchNews()
      .then((data) => {
        if (active) setNewsItems(data.news || [])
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
    <main className="news-page">
      <AboutHero title="News & Press Releases" label="News & Press Releases" />
      <section className="news-content">
        <div className="news-content__inner">
          <div className="news-content__heading">
            <span className="news-content__eyebrow">Updates</span>
            <h2>Latest News</h2>
            <p>News and announcements from ProAzure Academy.</p>
          </div>

          {loading ? (
            <p className="news-state">Loading news...</p>
          ) : error ? (
            <p className="news-state news-state--error">{error}</p>
          ) : newsItems.length === 0 ? (
            <p className="news-state">No news or press releases have been published yet.</p>
          ) : (
            <div className="news-grid">
              {newsItems.map((item) => (
                <article className="news-card" key={item.id}>
                  <div className="news-card__image-wrap">
                    <img className="news-card__image" src={item.imageUrl} alt={item.title} />
                  </div>
                  <div className="news-card__body">
                    <h3 className="news-card__title">{item.title}</h3>
                    {item.summary && <p className="news-card__summary">{item.summary}</p>}
                    <a
                      className="news-card__button"
                      href={`/about/news-and-press-releases/${item.slug}`}
                    >
                      Learn More
                    </a>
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
