import AboutHero from './AboutHero.jsx'

export default function ICTAcademyReachPage() {
  return (
    <main className="reach-page">
      <AboutHero title="ProAzure Academy Reach" label="ProAzure Academy Reach" />
      <section className="reach-intro">
        <div className="reach-intro__inner">
          <h1>ProAzure Academy Reach</h1>
        </div>
      </section>
      <section className="reach-content">
        <div className="reach-empty" role="status">
          <span className="reach-empty__badge">Coming Soon</span>
          <h2>ProAzure Academy Reach details are on the way</h2>
          <p>Our reach, partnerships, and community updates will appear here shortly.</p>
        </div>
      </section>
    </main>
  )
}
