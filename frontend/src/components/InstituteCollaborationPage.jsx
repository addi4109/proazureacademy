import { useEffect, useState } from 'react'
import AboutHero, { aboutImage } from './AboutHero.jsx'
import { fetchUniversities } from '../lib/executiveTeam.js'
import { instituteCollaborationAbout } from '../lib/servicePages.js'
import industryInstituteImage from '../assets/Industry-Institute-Interaction.jpeg'

const collaborationAreas = [
  {
    title: 'Industry-Sponsored Centers of Excellence',
    description:
      'Establish technology-focused Centers of Excellence (CoEs) within educational institutions to promote practical learning, innovation, and industry-relevant skills.',
  },
  {
    title: 'Skill Development & Technology Training',
    description:
      'Provide structured training programs in emerging technologies, programming, automation, artificial intelligence, and other industry-relevant domains.',
  },
  {
    title: 'Faculty Development Programs',
    description:
      'Organize Faculty Development Programs (FDPs), technical workshops, and knowledge-sharing sessions to strengthen teaching capabilities.',
  },
  {
    title: 'Industry Interaction',
    description:
      'Facilitate expert lectures, industry interactions, technical seminars, mentorship sessions, and exposure to professional practices.',
  },
  {
    title: 'Research & Innovation',
    description:
      'Encourage collaborative projects, technical research, innovation activities, prototype development, and problem-solving initiatives.',
  },
  {
    title: 'Student Projects & Career Development',
    description:
      'Support students through real-world project exposure, career guidance, technical mentoring, and opportunities to develop professional competencies.',
  },
]

const collaborationProcess = [
  {
    title: 'Institution Registration',
    description: 'Institutions submit their collaboration interest through the ProAzure Academy portal.',
  },
  {
    title: 'Verification & Evaluation',
    description: 'Our dedicated team reviews institutional details and relevant documents.',
  },
  {
    title: 'Discussion & Planning',
    description: 'Both parties identify collaboration objectives, requirements, and areas of mutual interest.',
  },
  {
    title: 'MoU & Partnership Framework',
    description: 'Formalize the collaboration through mutually agreed terms and responsibilities.',
  },
  {
    title: 'Program Implementation',
    description: 'Conduct training programs, workshops, FDPs, CoE activities, and other approved initiatives.',
  },
  {
    title: 'Monitoring & Progress Evaluation',
    description: 'Review program outcomes, student participation, institutional engagement, and development opportunities.',
  },
]

const institutionBenefits = [
  'Access to industry-oriented learning initiatives.',
  'Opportunities to establish Centers of Excellence.',
  'Faculty upskilling and professional development.',
  'Exposure to emerging technologies and industry practices.',
  'Collaborative research and innovation opportunities.',
  'Improved student technical and professional competencies.',
  'Industry interaction and project-based learning.',
  'Structured institutional development initiatives.',
]

const collaborationVision =
  'To create a connected educational ecosystem where institutions, industry professionals, educators, and learners work together to develop future-ready talent through technology, innovation, research, and practical education.'

export default function InstituteCollaborationPage() {
  const [universities, setUniversities] = useState([])

  useEffect(() => {
    let active = true

    fetchUniversities()
      .then((data) => {
        if (active) setUniversities(data.universities || [])
      })
      .catch(() => {
        if (active) setUniversities([])
      })

    return () => {
      active = false
    }
  }, [])

  const partnerLogos = universities.filter((university) => university.imageUrl)
  const marqueeRows =
    partnerLogos.length >= 4
      ? [0, 1, 2, 3].map((rowIndex) =>
          partnerLogos.filter((_, index) => index % 4 === rowIndex)
        )
      : [partnerLogos, partnerLogos, partnerLogos, partnerLogos]

  return (
    <main className="ic-page">
      <AboutHero
        title="Institute Collaboration"
        label="Institute Collaboration"
        image={aboutImage}
      />

      <section className="ic-intro">
        <div className="ic-intro__inner ic-intro__inner--with-image">
          <article className="pillar-row ic-intro-pillar ic-intro-card">
            <div className="ic-intro-card__header">
              <span className="ic-section__eyebrow">Institute Collaboration</span>
              <h2>Building Strong Partnerships Between Academia and Industry</h2>
            </div>
            <div className="pillar-row__copy">
              {instituteCollaborationAbout.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <div className="pillar-row__media">
              <img src={industryInstituteImage} alt="ProAzure Academy industry institute collaboration" />
            </div>
          </article>
        </div>
      </section>

      <section className="ic-section ic-areas">
        <div className="ic-section__inner">
          <span className="ic-section__eyebrow">Partnership Framework</span>
          <h2>Our Key Collaboration Areas</h2>
          <div className="ic-areas__grid">
            {collaborationAreas.map((area, index) => (
              <article className="ic-area-card" key={area.title}>
                <span className="ic-area-card__number">{index + 1}</span>
                <div>
                  <h3>{area.title}</h3>
                  <p>{area.description}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="ic-section ic-process">
        <div className="ic-section__inner">
          <span className="ic-section__eyebrow">How We Work</span>
          <h2>Our Collaboration Process</h2>
          <ol className="ic-process__rail">
            {collaborationProcess.map((step, index) => (
              <li key={step.title}>
                <span className="ic-step__number">{String(index + 1).padStart(2, '0')}</span>
                <div className="ic-step__card">
                  <h3>{step.title}</h3>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="ic-section ic-benefits">
        <div className="ic-section__inner">
          <span className="ic-section__eyebrow">Institutional Value</span>
          <h2>Benefits for Educational Institutions</h2>
          <ul className="ic-benefits__list">
            {institutionBenefits.map((benefit, index) => (
              <li key={benefit}>
                <span className="ic-benefit__number">{String(index + 1).padStart(2, '0')}</span>
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="ic-section ic-vision">
        <div className="ic-section__inner">
          <span className="ic-section__eyebrow">Looking Ahead</span>
          <h2>Our Collaboration Vision</h2>
          <p className="ic-vision__text">{collaborationVision}</p>
        </div>
      </section>

      {partnerLogos.length > 0 && (
        <section className="ic-section ic-partners">
          <div className="ic-section__inner">
            <span className="ic-section__eyebrow">Trusted Network</span>
            <h2>Our Institute Partners</h2>
            <div className="ic-marquees" aria-label="Institute partners">
              {marqueeRows.map((rowLogos, row) => (
                rowLogos.length > 0 && (
                  <div
                    className={`ic-marquee${row % 2 === 1 ? ' ic-marquee--reverse' : ''}`}
                    key={row}
                    aria-hidden={row > 0 ? 'true' : undefined}
                  >
                    <div className="ic-marquee__track">
                      {[0, 1].map((copy) => (
                        <div className="ic-marquee__group" key={copy} aria-hidden={copy === 1 ? 'true' : undefined}>
                          {rowLogos.map((university) => (
                            <div className="ic-marquee__item" key={`${row}-${copy}-${university.id}`}>
                              <img
                                src={university.imageUrl}
                                alt={university.name}
                                className="ic-marquee__logo"
                              />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                )
              ))}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
