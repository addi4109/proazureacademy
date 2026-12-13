import { useState } from 'react'
import { API_BASE } from '@/lib/apiConfig.js'
import AboutHero, { aboutImage } from './AboutHero.jsx'
import centerOfExcellenceImage from '../assets/center-of-excellance.png'

function CardIcon({ children }) {
  return (
    <svg
      className="card-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function CoEIcon({ name }) {
  const icons = {
    data: (
      <>
        <path d="M3 20h18" />
        <path d="M6 20V11M11 20V5M16 20v-6M21 20v-9" />
      </>
    ),
    robotics: (
      <>
        <rect x="4" y="8" width="16" height="12" rx="3" />
        <path d="M12 4v4M9 4h6M2 12v4M22 12v4" />
        <circle cx="9" cy="13" r="1" />
        <circle cx="15" cy="13" r="1" />
        <path d="M9 17h6" />
      </>
    ),
    communication: (
      <>
        <path d="M4 5h16v11H8l-4 4V5Z" />
        <path d="M8 9h8M8 12h5" />
      </>
    ),
    cloud: (
      <>
        <path d="M7 18h10a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.2 9.2 4.4 4.4 0 0 0 7 18Z" />
        <path d="M9 14h6" />
      </>
    ),
    security: (
      <>
        <path d="M12 3 5 6v5c0 4.4 2.9 8.2 7 10 4.1-1.8 7-5.6 7-10V6l-7-3Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    agents: (
      <>
        <rect x="4" y="7" width="12" height="10" rx="3" />
        <path d="M16 10h3a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-3" />
        <circle cx="8.5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
      </>
    ),
  }

  return <CardIcon>{icons[name]}</CardIcon>
}

const coeDomains = [
  {
    icon: 'data',
    title: 'Data Science, Artificial Intelligence & Machine Learning',
    description:
      'Develop skills in data analytics, Python programming, machine learning, artificial intelligence, generative AI, and intelligent applications.',
    tags: ['Data Analytics', 'AI', 'ML'],
  },
  {
    icon: 'robotics',
    title: 'Robotics & Intelligent Automation',
    description:
      'Explore robotics fundamentals, automation concepts, RPA, IoT, embedded systems, and intelligent automation applications.',
    tags: ['Robotics', 'RPA', 'IoT'],
  },
  {
    icon: 'communication',
    title: 'Professional Skills & Career Development',
    description:
      'Enhance communication, teamwork, leadership, presentation skills, aptitude, and professional readiness.',
    tags: ['Soft Skills', 'Career Skills'],
  },
  {
    icon: 'cloud',
    title: 'Software Development & Cloud Computing CoE',
    description:
      'Build full-stack development, DevOps, cloud architecture, containerization, and deployment skills through industry-oriented projects.',
    tags: ['Cloud', 'DevOps'],
  },
  {
    icon: 'security',
    title: 'Cybersecurity & Digital Technology CoE',
    description:
      'Learn security fundamentals, threat modelling, secure coding, network defence, digital forensics, and cyber resilience practices.',
    tags: ['Cybersecurity', 'Digital Tech'],
  },
  {
    icon: 'agents',
    title: 'Agentic AI and Harness Engineering CoE',
    description:
      'Explore autonomous AI agents, tool orchestration, evaluation harnesses, guardrails, and production-grade agent workflows.',
    tags: ['Agentic AI', 'Harness'],
  },
]

const coeServices = [
  'CoE planning and domain selection',
  'Industry-oriented training programs',
  'Practical workshops and laboratory activities',
  'Student projects and innovation challenges',
  'Faculty Development Programs',
  'Industry expert sessions',
  'Technical seminars and corporate visits',
  'Training assessment and completion certificates',
  'Annual CoE activity planning and reporting',
]

export default function CentersOfExcellencePage() {
  const [coeSubmitted, setCoeSubmitted] = useState(false)

  async function handleCoeSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      const response = await fetch(`${API_BASE}/enquiries`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          organization: data.get('institution'),
          interestedIn: data.get('domain'),
          requirement: data.get('message'),
          source: 'Center of Excellence Enquiry',
        }),
      })
      if (!response.ok) throw new Error('Failed to submit enquiry')
      setCoeSubmitted(true)
      form.reset()
    } catch {
      setCoeSubmitted(false)
    }
  }

  return (
    <main className="coe-page">
      <AboutHero
        title="Centers of Excellence"
        label="Centers of Excellence"
        image={aboutImage}
      />

      <section className="coe-intro">
        <div className="coe-intro__inner" data-reveal>
          <article className="pillar-row coe-intro-card">
            <div className="coe-intro-card__header">
              <span className="coe-intro__eyebrow">Center of Excellence</span>
              <h2>Transforming Academic Learning into Industry Skills</h2>
            </div>
            <div className="pillar-row__copy">
              <p>
                ProAzure Academy supports educational institutions in establishing and
                developing industry-oriented Centers of Excellence that promote practical
                learning, innovation, and technology skill development. Each center is
                shaped around the institution&apos;s academic goals and regional industry
                needs, creating a dedicated space where curriculum, technology, and
                hands-on practice come together.
              </p>
              <p>
                Our CoE programs are designed to provide students and faculty with exposure to
                emerging technologies, industry practices, hands-on training, and real-world
                project experience. The initiative includes modern technology labs, faculty
                enablement, expert sessions, project mentoring, certification support, and
                continuous activity planning to ensure sustained impact throughout the year.
              </p>
              <p>
                Every Center of Excellence is developed through a structured partnership
                model covering needs assessment, domain selection, infrastructure guidance,
                curriculum alignment, and periodic review. This keeps the center relevant,
                measurable, and closely connected to evolving technology and career
                requirements.
              </p>
            </div>
            <div className="pillar-row__media">
              <img
                src={centerOfExcellenceImage}
                alt="ProAzure Academy Center of Excellence"
              />
            </div>
          </article>
        </div>
      </section>

      <section className="coe-domains">
        <div className="coe-domains__inner">
          <h2 data-reveal>ProAzure Academy CoE Domains</h2>
          <div className="centers__grid" data-reveal>
            {coeDomains.map(({ icon, title, description, tags }) => (
              <article className="centers__card" key={title}>
                <span className="centers__card-icon" aria-hidden="true">
                  <CoEIcon name={icon} />
                </span>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="centers__tags">
                  {tags.map((tag) => (
                    <span className="centers__tag" key={tag}>
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="coe-services">
        <div className="coe-services__inner">
          <h2 data-reveal>CoE Services for Institutions</h2>
          <ul className="coe-services__list" data-reveal>
            {coeServices.map((service, index) => (
              <li key={service}>
                <span className="coe-service__number">{String(index + 1).padStart(2, '0')}</span>
                <span>{service}</span>
              </li>
            ))}
          </ul>
          <p className="coe-services__note" data-reveal>
            Each Center of Excellence can be developed according to the institution&apos;s
            department requirements, infrastructure, student strength, and academic
            objectives.
          </p>
        </div>
      </section>

      <section className="coe-enquiry">
        <div className="coe-enquiry__inner">
          <h2 data-reveal>Center of Excellence Enquiry</h2>
          <form className="coe-enquiry__form" data-reveal onSubmit={handleCoeSubmit}>
            <div className="coe-enquiry__grid">
              <label className="coe-enquiry__field">
                <span>Full Name</span>
                <input type="text" name="name" placeholder="Enter your full name" required />
              </label>
              <label className="coe-enquiry__field">
                <span>Email Address</span>
                <input type="email" name="email" placeholder="Enter your email address" required />
              </label>
              <label className="coe-enquiry__field">
                <span>Phone Number</span>
                <input type="tel" name="phone" placeholder="Enter your phone number" pattern="[0-9+\-\s]{7,15}" required />
              </label>
              <label className="coe-enquiry__field">
                <span>Institution Name</span>
                <input type="text" name="institution" placeholder="Enter your institution name" required />
              </label>
              <label className="coe-enquiry__field coe-enquiry__field--full">
                <span>Preferred CoE Domain</span>
                <select name="domain" defaultValue="" required>
                  <option value="" disabled>Select a domain</option>
                  {coeDomains.map(({ title }) => (
                    <option key={title} value={title}>{title}</option>
                  ))}
                </select>
              </label>
              <label className="coe-enquiry__field coe-enquiry__field--full">
                <span>Message</span>
                <textarea name="message" rows="5" placeholder="Tell us about your Center of Excellence requirement" required />
              </label>
            </div>
            {coeSubmitted && (
              <p className="contact-form__success" role="status">
                Thanks for reaching out. We'll get back to you soon.
              </p>
            )}
            <button className="coe-enquiry__submit" type="submit">Submit Enquiry</button>
          </form>
        </div>
      </section>
    </main>
  )
}
