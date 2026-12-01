import { useEffect, useState } from 'react'
import AboutHero from './AboutHero.jsx'
import { fetchNewsBySlug } from '../lib/executiveTeam.js'

export default function NewsDetailPage({ slug }) {
  const [news, setNews] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setNews(null)

    fetchNewsBySlug(slug)
      .then((data) => {
        if (active) setNews(data.news)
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
  }, [slug])

  const paragraphs = String(news?.content || '')
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)

  return (
    <main className="news-detail-page">
      <AboutHero
        title={news?.title || 'News & Press Releases'}
        label={news?.title || 'News & Press Releases'}
      />
      <section className="news-detail-content">
        <div className="news-detail__inner">
          {loading ? (
            <p className="news-state">Loading news...</p>
          ) : error || !news ? (
            <div className="news-state news-state--error">
              <h2>News not found</h2>
              <p>{error || 'This news item is not available.'}</p>
              <a className="news-detail__back" href="/about/news-and-press-releases">
                Back to News &amp; Press Releases
              </a>
            </div>
          ) : (
            <article className="news-detail__article">
              <div className="news-detail__top">
                <div className="news-detail__image-wrap">
                  <img className="news-detail__image" src={news.imageUrl} alt={news.title} />
                </div>
                <div className="news-detail__copy">
                  <span className="news-detail__eyebrow">News &amp; Press Releases</span>
                  <h2>{news.title}</h2>
                  {news.summary && <p className="news-detail__description">{news.summary}</p>}
                  {paragraphs[0] && (
                    <p className="news-detail__paragraph">{paragraphs[0]}</p>
                  )}
                </div>
              </div>
              {paragraphs.length > 1 && (
                <div className="news-detail__more">
                  {paragraphs.slice(1).map((paragraph, index) => (
                    <p className="news-detail__paragraph" key={`${news.id}-more-${index}`}>
                      {paragraph}
                    </p>
                  ))}
                </div>
              )}
              <a className="news-detail__back" href="/about/news-and-press-releases">
                Back to News &amp; Press Releases
              </a>
            </article>
          )}
        </div>
      </section>
    </main>
  )
}
