import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import facultyDevelopmentImage from './assets/faculty-devlopment.jpg'
import entrepreneurshipImage from './assets/entrepreneurship-development.jpeg'
import researchImage from './assets/research-and-publications.jpg'
import digitalEmpowermentImage from './assets/digital-empowerment.jpg'
import industryInstituteImage from './assets/Industry-Institute-Interaction.jpeg'
import roleLernerImage from './assets/role-lerner.png'
import roleInstitutionImage from './assets/role-institution-and-educators.png'
import facultyRoleImage from './assets/role-collaborators.png'
import aboutHeroImage from './assets/slide4.jpg'
import aboutImage from './assets/about-img.jpg'
import centerOfExcellenceImage from './assets/center-of-excellance.png'
import studentImage from './assets/student.png'
import NavBar from './components/NavBar.jsx'
import { API_BASE } from './lib/apiConfig.js'
import AdminLoginPage from './admin/components/AdminLoginPage.jsx'
import AdminDashboard from './admin/components/AdminDashboard.jsx'
import AdminChoicePage from './AdminChoicePage.jsx'

import PortalAdminDashboard from './portal-admin/components/AdminDashboard.jsx'
import Hero from './components/Hero.jsx'
import Footer from './components/Footer.jsx'
import AboutHero from './components/AboutHero.jsx'
import LoginPage from './components/LoginPage.jsx'
import RegisterPage from './components/RegisterPage.jsx'
import ForgotPasswordPage from './components/ForgotPasswordPage.jsx'
import ResetPasswordPage from './components/ResetPasswordPage.jsx'
import VerifyEmailPage from './components/VerifyEmailPage.jsx'
import PendingApprovalPage from './components/PendingApprovalPage.jsx'
import ExecutiveTeamPage from './components/ExecutiveTeamPage.jsx'
import AwardsCertificatesPage from './components/AwardsCertificatesPage.jsx'
import ProgramPage from './components/ProgramPage.jsx'
import ServicePage from './components/ServicePage.jsx'
import CentersOfExcellencePage from './components/CentersOfExcellencePage.jsx'
import InstituteCollaborationPage from './components/InstituteCollaborationPage.jsx'
import { findServicePage, serviceHref, servicePages } from './lib/servicePages.js'
import NewsPressPage from './components/NewsPressPage.jsx'
import NewsDetailPage from './components/NewsDetailPage.jsx'
import CorporatePartnersPage from './components/CorporatePartnersPage.jsx'
import NodalUniversitiesPage from './components/NodalUniversitiesPage.jsx'
import InstitutePartnerPage from './components/InstitutePartnerPage.jsx'
import PrivacyPolicyPage from './components/PrivacyPolicyPage.jsx'

function IconBase({ children }) {
  return (
    <svg
      className="what-we-do__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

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

function ServiceIcon({ name }) {
  const icons = {
    institute: (
      <>
        <path d="M3 21h18" />
        <path d="M5 21V9l7-4 7 4v12" />
        <path d="M9 21v-6h6v6" />
        <path d="M9 10h.01M12 10h.01M15 10h.01" />
      </>
    ),
    technology: (
      <>
        <rect x="7" y="7" width="10" height="10" rx="2" />
        <path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" />
        <rect x="10" y="10" width="4" height="4" />
      </>
    ),
    faculty: (
      <>
        <rect x="3" y="4" width="18" height="13" rx="2" />
        <circle cx="9" cy="10" r="2" />
        <path d="M14 9h4M14 12h4M8 21h8M12 17v4" />
      </>
    ),
    industry: (
      <>
        <path d="M3 21V9l6 4V9l6 4V6h4a2 2 0 0 1 2 2v13H3Z" />
        <path d="M7 17h2M13 17h2M19 17h.01" />
      </>
    ),
    career: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="5" />
        <circle cx="12" cy="12" r="1" />
      </>
    ),
    projects: (
      <>
        <path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4 17l3 3 5.5-5.5a4 4 0 0 0 5.2-5.2l-3 3-3-.8-.8-3 3.8-2.2Z" />
      </>
    ),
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

function FacultyIcon() {
  return (
    <IconBase>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </IconBase>
  )
}

function EntrepreneurshipIcon() {
  return (
    <IconBase>
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M15.09 14c.18-.98.65-1.74 1.41-2.5A4.65 4.65 0 0 0 18 8 6 6 0 0 0 6 8c0 1 .23 2.23 1.5 3.5A4.61 4.61 0 0 1 8.91 14" />
    </IconBase>
  )
}

function ResearchIcon() {
  return (
    <IconBase>
      <path d="M12 7v14" />
      <path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z" />
    </IconBase>
  )
}

function DigitalIcon() {
  return (
    <IconBase>
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8" />
      <path d="M12 17v4" />
    </IconBase>
  )
}

function NetworkIcon() {
  return (
    <IconBase>
      <rect x="16" y="16" width="6" height="6" rx="1" />
      <rect x="2" y="16" width="6" height="6" rx="1" />
      <rect x="9" y="2" width="6" height="6" rx="1" />
      <path d="M5 16v-3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v3" />
      <path d="M12 8v4" />
    </IconBase>
  )
}

function FocusIconBase({ children }) {
  return (
    <svg
      className="about-info__icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  )
}

function QualityEducationIcon() {
  return (
    <FocusIconBase>
      <path d="M12 6.5c2-1.4 4.5-2 7-1.5v12c-2.5-.5-5 0-7 1.5-2-1.5-4.5-2-7-1.5v-12c2.5-.5 5 0 7 1.5Z" />
      <path d="M12 6.5v12" />
    </FocusIconBase>
  )
}

function PracticalLearningIcon() {
  return (
    <FocusIconBase>
      <path d="M14.5 6.5a3.5 3.5 0 0 0-4.6 4.4L4 17l3 3 6.1-5.9a3.5 3.5 0 0 0 4.4-4.6l-2.5 2.5-2.5-.5-.5-2.5 2.6-2.5Z" />
    </FocusIconBase>
  )
}

function CareerGuidanceIcon() {
  return (
    <FocusIconBase>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" />
    </FocusIconBase>
  )
}

function ContinuousImprovementIcon() {
  return (
    <FocusIconBase>
      <path d="m3 17 6-6 4 4 8-8" />
      <path d="M17 7h4v4" />
    </FocusIconBase>
  )
}

const focusAreas = [
  {
    title: 'Faculty Excellence & Development',
    slug: 'faculty-development',
    Icon: FacultyIcon,
    image: facultyDevelopmentImage,
    detail:
      'The aim of India’s higher education system is attaining sustainable development and achieving higher growth rates which could be enabled through creation, transmission and dissemination of knowledge. Higher education at all levels in the country is witnessing a consistent growth pattern marked by the setting up of new institutions and the improvement of the existing ones. Demand for qualified teachers and faculty members over the next few years would be substantial and will become extremely critical for states to expand the current institutional capacities, not only of infrastructure but also of qualified and trained faculty members.',
  },
  {
    title: 'Entrepreneurship & Innovation',
    slug: 'entrepreneurship-development',
    Icon: EntrepreneurshipIcon,
    image: entrepreneurshipImage,
    detail:
      'Entrepreneurs play an important role in the economic development of a country. Successful entrepreneurs innovate, bring new products and concepts to the market, improve market efficiency, build wealth, create jobs, and enhance economic growth. Entrepreneurs convert ideas into economic opportunities through innovations which are considered to be major source of competitiveness in an increasingly globalizing world economy.',
  },
  {
    title: 'Research, Innovation & Publications',
    slug: 'research-and-publications',
    Icon: ResearchIcon,
    image: researchImage,
    detail:
      'India is rapidly enlarging its research presence globally. Its output expanded nearly three times the world average over the last decade, some 146%, from 21,269 Web of Science papers in 2003 to 45,639 in 2012. It is an impressive growth and gained for the nation an increase in world share of 1.1%, from 2.5% to 3.6%.For 2008 to 2012, India captured its greatest world share of papers in engineering and technology at 4.8%.',
  },
  {
    title: 'Digital Literacy & Transformation',
    slug: 'digital-empowerment',
    Icon: DigitalIcon,
    image: digitalEmpowermentImage,
    detail:
      'In a country with more than 6,50,000 villages, where more than half of its population live in rural areas and villages. Most are remote and too isolated to benefit from the country’s impressive economic progress. Yet there’s a growing desire among people in rural India to be part of the modern Digital India. But the last-mile delivery has always been a challenge for India due to low technology literacy among the rural citizens.',
  },
  {
    title: 'Industry-Institute Collaboration',
    slug: 'industry-institute-interaction',
    Icon: NetworkIcon,
    image: industryInstituteImage,
    detail:
      'With the advent of globalization and opening up of Indian economy to outside world, competition among industries has become stiff. To solve their engineering problems they look up now to engineering institutions. Similarly, there is an urgent need to prepare engineering students for jobs in multinational companies, by exposing them to newer technologies and engineering methodologies.',
  },
]

const whatWeDoCards = [
  {
    slug: 'institute-collaboration',
    icon: 'institute',
    title: 'Institute Collaboration',
    description:
      'MoUs, academic partnerships, CoE planning, and customized institutional skill development initiatives.',
    linkLabel: 'Explore collaboration',
    href: serviceHref('institute-collaboration'),
  },
  {
    slug: 'technology-training',
    icon: 'technology',
    title: 'Technology Training',
    description:
      'Practical learning in AI, Data Science, Machine Learning, Robotics, and Intelligent Automation.',
    linkLabel: 'Explore programs',
    href: serviceHref('technology-training'),
  },
  {
    slug: 'faculty-development',
    icon: 'faculty',
    title: 'Faculty Development',
    description:
      'Technical FDPs, train-the-trainer sessions, and emerging technology upskilling for educators.',
    linkLabel: 'Plan an FDP',
    href: serviceHref('faculty-development'),
  },
  {
    slug: 'industry-interaction',
    icon: 'industry',
    title: 'Industry Interaction',
    description:
      'Expert talks, corporate visits, industry mentoring, project reviews, and innovation activities.',
    linkLabel: 'Connect with us',
    href: serviceHref('industry-interaction'),
  },
  {
    slug: 'student-career-services',
    icon: 'career',
    title: 'Student Career Services',
    description:
      'Communication, aptitude, resume preparation, interview readiness, and career guidance.',
    linkLabel: 'Student services',
    href: serviceHref('student-career-services'),
  },
  {
    slug: 'projects-and-innovation',
    icon: 'projects',
    title: 'Projects & Innovation',
    description:
      'Mini-projects, capstone guidance, prototypes, and practical problem-solving activities.',
    linkLabel: 'Build your skills',
    href: serviceHref('projects-and-innovation'),
  },
]

const centersOfExcellence = [
  {
    icon: 'data',
    title: 'Data Science, AI & ML CoE',
    description:
      'Python, data analytics, machine learning, generative AI, and intelligent applications.',
    tags: ['Data Analytics', 'AI', 'ML'],
  },
  {
    icon: 'robotics',
    title: 'Robotics & Intelligent Automation CoE',
    description: 'Robotics fundamentals, RPA, IoT, embedded systems, and automation applications.',
    tags: ['Robotics', 'RPA', 'IoT'],
  },
  {
    icon: 'communication',
    title: 'Professional Skills CoE',
    description: 'Communication, teamwork, leadership, presentation, aptitude, and career readiness.',
    tags: ['Soft Skills', 'Career Skills'],
  },
  {
    icon: 'cloud',
    title: 'Software Development & Cloud Computing CoE',
    description:
      'Full-stack development, DevOps, cloud architecture, containerization, and deployment.',
    tags: ['Cloud', 'DevOps'],
  },
  {
    icon: 'security',
    title: 'Cybersecurity & Digital Technology CoE',
    description:
      'Secure coding, threat modelling, network defence, digital forensics, and cyber resilience.',
    tags: ['Cybersecurity', 'Digital Tech'],
  },
  {
    icon: 'agents',
    title: 'Agentic AI and Harness Engineering CoE',
    description:
      'Autonomous agents, tool orchestration, evaluation harnesses, guardrails, and agent workflows.',
    tags: ['Agentic AI', 'Harness'],
  },
]

const growthPathways = [
  {
    id: 'colleges',
    eyebrow: 'For Colleges & Institutes',
    title: 'Build an Industry-Oriented Center of Excellence.',
    description:
      'ProAzure Academy works with colleges to identify technology needs and develop suitable CoE activities aligned with institutional objectives.',
    items: [
      'CoE domain selection and planning',
      'Training calendar and workshop delivery',
      'Faculty Development Programs',
      'Industry expert sessions and visits',
      'Student projects and assessments',
      'Activity reports and completion certificates',
    ],
    buttonLabel: 'Request a CoE Discussion',
    href: '/contact',
    image: centerOfExcellenceImage,
    imageAlt: 'Industry-oriented Center of Excellence',
  },
  {
    id: 'students',
    eyebrow: 'For Students',
    title: 'Prepare for the Future of Technology.',
    items: [
      'Learn emerging technologies',
      'Practice with guided assignments',
      'Develop project and presentation skills',
      'Improve resume and interview readiness',
      'Participate in industry interaction activities',
    ],
    buttonLabel: 'Enquire About Training',
    href: '/contact',
    image: studentImage,
    imageAlt: 'Student preparing for future technology',
  },
]

const impactStats = [
  {
    title: 'Institute Collaboration',
    description: 'Institutional partnerships and Centers of Excellence established',
    value: 300,
  },
  {
    title: 'Technology Training',
    description: 'Students trained through hands-on technology programs',
    value: 1000,
  },
  {
    title: 'Faculty Development',
    description: 'Faculty members trained through our programs',
    value: 4000,
  },
  {
    title: 'Industry Interaction',
    description: 'Industry and campus interactions conducted across India',
    value: 200,
  },
  {
    title: 'Student Career Services',
    description: 'Students supported with career readiness activities',
    value: 5000,
  },
  {
    title: 'Projects & Innovation',
    description: 'Student projects and prototypes guided',
    value: 5000,
  },
  {
    title: 'States Covered',
    description: 'States where our programs have reached',
    value: 20,
  },
  {
    title: 'International Coverage',
    description: 'Countries where our programs have reached',
    value: 10,
  },
]

const roles = [
  {
    title: 'Institutions and Educators',
    description: 'Partner with us to strengthen teaching, research, and student outcomes.',
    href: '/register',
    image: roleInstitutionImage,
    imageShape: 'rectangle',
    buttonLabel: 'Partner With Us',
  },
  {
    title: 'Faculty',
    description: 'Work with us on teaching, research, and industry initiatives.',
    href: '/register',
    image: facultyRoleImage,
    imageShape: 'rectangle',
    buttonLabel: 'Join As Faculty',
  },
  {
    title: 'Student',
    description: 'Explore programs and build the confidence to succeed in a changing world.',
    href: '/register',
    image: roleLernerImage,
    imageShape: 'rectangle',
    buttonLabel: 'Explore Programs',
  },
]

function ImpactNumber({ value }) {
  const ref = useRef(null)
  const [display, setDisplay] = useState(0)
  const started = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return undefined

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      setDisplay(value)
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || started.current) return
          started.current = true
          const duration = 1500
          const startTime = performance.now()
          const animate = (now) => {
            const progress = Math.min((now - startTime) / duration, 1)
            const eased = 1 - Math.pow(1 - progress, 3)
            setDisplay(Math.round(value * eased))
            if (progress < 1) requestAnimationFrame(animate)
          }
          requestAnimationFrame(animate)
          observer.unobserve(el)
        })
      },
      { threshold: 0.3 },
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [value])

  return (
    <p className="impact-card__number" ref={ref}>
      {display.toLocaleString()}
    </p>
  )
}

function ImpactCard({ title, description, value, href, ...props }) {
  const content = (
    <>
      <h3 className="impact-card__title">{title}</h3>
      <div className="impact-card__body">
        <ImpactNumber value={value} />
        <p className="impact-card__description">{description}</p>
      </div>
    </>
  )

  if (href) {
    return (
      <a className="impact-card impact-card--link" href={href} {...props}>
        {content}
      </a>
    )
  }

  return <article className="impact-card" {...props}>{content}</article>
}

export default function App() {
  const [contactSubmitted, setContactSubmitted] = useState(false)
  const [activeServiceSlug, setActiveServiceSlug] = useState(whatWeDoCards[0].slug)
  const detailRef = useRef(null)
  const cardRefs = useRef({})
  const pathname = window.location.pathname.replace(/\/$/, '') || '/'
  const isContactPage = pathname === '/contact'
  const isCentersPage = pathname === '/centers-of-excellence'
  const isInstitutePage =
    pathname === '/institute-collaboration' || pathname === '/services/institute-collaboration'
  const isLoginPage = pathname === '/login' || pathname === '/register'
  const isForgotPasswordPage = pathname === '/forgot-password'
  const isResetPasswordPage = pathname === '/reset-password'
  const isVerifyEmailPage = pathname === '/verify-email'
  const isPrivacyPolicyPage = pathname === '/privacy-policy'
  const isPendingApprovalPage = pathname === '/pending-approval'
  const isExecutiveTeamPage = pathname === '/about/executive-team'
  const isPillarsPage =
    pathname === '/about/6-core-pillars' || pathname === '/about/5-core-pillars'
  const isAwardsPage = pathname === '/about/awards-and-certificates'
  const isNodalUniversitiesPage = pathname === '/about/nodal-universities'
  const isInstitutePartnerPage = pathname === '/about/institute-partner'
  const isCorporatePartnersPage = pathname === '/technology-ecosystem'
  const isNewsPage = pathname === '/about/news-and-press-releases' || pathname === '/news'
  const newsDetailMatch = pathname.match(
    /^\/(?:about\/)?news-and-press-releases\/([^/]+)$/,
  )
  const isNewsDetailPage = Boolean(newsDetailMatch)
  const isAboutPage =
    pathname === '/about' ||
    pathname.startsWith('/about/') ||
    pathname === '/about-proazureacademy'
  const programPage = focusAreas.find(
    (area) => `/${area.slug}` === pathname || `/initiatives/${area.slug}` === pathname,
  )
  const servicePage = findServicePage(pathname)
  const activeWhatWeDo = servicePages.find(({ slug }) => slug === activeServiceSlug)
  const activeWhatWeDoCard = whatWeDoCards.find(({ slug }) => slug === activeServiceSlug)
  const isHomePage =
    !isAboutPage &&
    !isContactPage &&
    !isCentersPage &&
    !isInstitutePage &&
    !isLoginPage &&
    !isForgotPasswordPage &&
    !isResetPasswordPage &&
    !isVerifyEmailPage &&
    !isPrivacyPolicyPage &&
    !isPendingApprovalPage &&
    !programPage &&
    !servicePage &&
    !isNewsPage &&
    !isNewsDetailPage &&
    !isCorporatePartnersPage
  useEffect(() => {
    const items = Array.from(document.querySelectorAll('[data-reveal]'))
    if (!items.length) return undefined

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'))
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    )

    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [pathname])

  useLayoutEffect(() => {
    if (!activeServiceSlug) return undefined

    const updateArrowPosition = () => {
      const panel = detailRef.current
      const card = cardRefs.current[activeServiceSlug]
      if (!panel || !card) return

      const panelRect = panel.getBoundingClientRect()
      const cardRect = card.getBoundingClientRect()
      const left = cardRect.left + cardRect.width / 2 - panelRect.left
      const clampedLeft = Math.min(Math.max(left, 24), panelRect.width - 24)
      panel.style.setProperty('--wwd-arrow-left', `${clampedLeft}px`)
    }

    updateArrowPosition()
    window.addEventListener('resize', updateArrowPosition)
    return () => window.removeEventListener('resize', updateArrowPosition)
  }, [activeServiceSlug])

  async function handleContactSubmit(event) {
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
          organization: data.get('organization'),
          interestedIn: data.get('interestedIn'),
          requirement: data.get('requirement'),
          source: 'Contact Us',
        }),
      })
      if (!response.ok) throw new Error('Failed to submit enquiry')
      setContactSubmitted(true)
      form.reset()
    } catch {
      setContactSubmitted(false)
    }
  }

  if (window.location.pathname.startsWith('/admin')) {
    const adminPath = window.location.pathname.replace(/\/+$/, '') || '/admin'

    // Admin login chooser: two separate cards.
    if (adminPath === '/admin/login') return <AdminChoicePage />
    if (adminPath === '/admin/login/website') return <AdminLoginPage />
    if (adminPath === '/admin/login/portal') return <AdminLoginPage portal />

    // Separate admin panels; main `/admin` opens portal admin.
    if (adminPath === '/admin/website' || adminPath.startsWith('/admin/website/')) return <AdminDashboard />
    if (adminPath === '/admin/portal' || adminPath.startsWith('/admin/portal/')) return <PortalAdminDashboard />
    return <PortalAdminDashboard />
  }

  return (
    <>
      {!isVerifyEmailPage && <NavBar />}
      {pathname === '/login' && <LoginPage />}
      {pathname === '/register' && <RegisterPage />}
      {isForgotPasswordPage && <ForgotPasswordPage />}
      {isResetPasswordPage && <ResetPasswordPage />}
      {isVerifyEmailPage && <VerifyEmailPage />}
      {isPendingApprovalPage && <PendingApprovalPage />}
      {isPrivacyPolicyPage && <PrivacyPolicyPage />}
      {isExecutiveTeamPage && <ExecutiveTeamPage />}
      {programPage && <ProgramPage area={programPage} />}
      {servicePage && <ServicePage service={servicePage} />}
      {isContactPage && (
        <main className="contact-page">
          <section className="about-hero" aria-label="Contact ProAzure Academy">
            <img className="about-hero__image" src={aboutHeroImage} alt="" />
            <div className="about-hero__content">
              <h1>Contact Us</h1>
            </div>
          </section>
          <section className="contact-intro">
            <div className="contact-intro__inner">
              <p>
                Have a question or want to know more about our programs? Send us a message
                and our team will get back to you.
              </p>
            </div>
          </section>
          <section className="contact-content">
            <div className="contact-grid">
              <article className="contact-card">
                <h2>Send a Message</h2>
                <form className="contact-form" onSubmit={handleContactSubmit}>
                  <div className="contact-form__row">
                    <div className="contact-field">
                      <label htmlFor="contact-name">Full Name *</label>
                      <input id="contact-name" name="name" type="text" placeholder="Your name" required />
                    </div>
                    <div className="contact-field">
                      <label htmlFor="contact-email">Email *</label>
                      <input id="contact-email" name="email" type="email" placeholder="you@example.com" required />
                    </div>
                  </div>
                  <div className="contact-form__row">
                    <div className="contact-field">
                      <label htmlFor="contact-organization">Institute / Organization</label>
                      <input
                        id="contact-organization"
                        name="organization"
                        type="text"
                        placeholder="College or company"
                      />
                    </div>
                    <div className="contact-field">
                      <label htmlFor="contact-interest">Interested In</label>
                      <select id="contact-interest" name="interestedIn" defaultValue="">
                        <option value=""></option>
                        <option value="center-of-excellence">Center of Excellence</option>
                      </select>
                    </div>
                  </div>
                  <div className="contact-field">
                    <label htmlFor="contact-message">Your Requirement *</label>
                    <textarea
                      id="contact-message"
                      name="requirement"
                      placeholder="Briefly describe your requirement..."
                      required
                    />
                  </div>
                  {contactSubmitted && (
                    <p className="contact-form__success" role="status">
                      Thanks for reaching out. We'll get back to you soon.
                    </p>
                  )}
                  <button className="contact-submit" type="submit">
                    Submit Enquiry
                  </button>
                </form>
              </article>
              <aside className="contact-card">
                <h2>Contact Details</h2>
                <div className="contact-details">
                  <div className="contact-detail">
                    <h3>Email</h3>
                    <a href="mailto:proazureacademy@gmail.com">proazureacademy@gmail.com</a>
                  </div>
                  <div className="contact-detail">
                    <h3>Phone</h3>
                    <a href="tel:+919876543210">+91 98765 43210</a>
                  </div>
                  <div className="contact-detail">
                    <h3>Address</h3>
                    <p>Office No. 306, Gera's Imperium Alpha, Near EON IT Park, Kharadi, Pune 411014, Maharashtra, India</p>
                  </div>
                  <div className="contact-detail">
                    <h3>Working Hours</h3>
                    <p>Monday to Saturday, 9:00 AM to 6:00 PM</p>
                  </div>
                </div>
              </aside>
            </div>
            <div className="contact-map-intro">
              <h2>Visit Us in Pune</h2>
              <p>
                Find ProAzure Software Solutions Pvt Ltd at our Kharadi office, near EON IT
                Park.
              </p>
            </div>
            <div className="contact-map">
              <iframe
                title="Google Map: ProAzure Software Solutions Pvt Ltd, Pune"
                src="https://www.google.com/maps?q=18.556375%2C73.955134&output=embed"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
              <div className="contact-map__label">
                ProAzure Software Solutions Pvt Ltd · Kharadi, Pune
              </div>
            </div>
          </section>
        </main>
      )}
      {isCentersPage && <CentersOfExcellencePage />}
      {isInstitutePage && <InstituteCollaborationPage />}
      {isPillarsPage && (
        <main className="pillars-page">
          <section className="about-hero" aria-label="6 Core Pillars">
            <img className="about-hero__image" src={aboutHeroImage} alt="" />
            <div className="about-hero__content">
              <h1 data-reveal>6 Core Pillars</h1>
            </div>
          </section>
          <section className="pillars-intro">
            <div className="pillars-intro__inner" data-reveal>
              <p>
                ProAzure Academy focuses on six connected areas that build knowledge,
                practical skills, confidence and industry readiness.
              </p>
            </div>
          </section>
          <section className="pillars-list">
            <div className="pillars-list__inner">
              {servicePages.map(
                ({ title, description, details, highlights, image }, index) => (
                  <article
                    className={`pillar-row${
                      index % 2 === 1 ? ' pillar-row--reverse' : ''
                    }`}
                    key={title}
                    data-reveal
                  >
                    <div className="pillar-row__copy">
                      <span className="pillar-row__number">Pillar {index + 1}</span>
                      <h2>{title}</h2>
                      <p>{description}</p>
                      <p>{details}</p>
                      <ul className="pillar-row__list">
                        {highlights.map((highlight) => (
                          <li key={highlight}>{highlight}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="pillar-row__media">
                      <img src={image} alt={title} />
                    </div>
                  </article>
                ),
              )}
            </div>
          </section>
        </main>
      )}
      {isNewsDetailPage && (
        <NewsDetailPage slug={decodeURIComponent(newsDetailMatch[1])} />
      )}
      {isNewsPage && <NewsPressPage />}
      {isCorporatePartnersPage && <CorporatePartnersPage />}
      {isNodalUniversitiesPage && <NodalUniversitiesPage />}
      {isInstitutePartnerPage && <InstitutePartnerPage />}
      {isAwardsPage && <AwardsCertificatesPage />}
      {isAboutPage &&
        !isPillarsPage &&
        !isAwardsPage &&
        !isNewsPage &&
        !isNewsDetailPage &&
        !isCorporatePartnersPage &&
        !isNodalUniversitiesPage &&
        !isInstitutePartnerPage &&
        !isExecutiveTeamPage && (
        <main className="about-page">
          <AboutHero />
          <section className="about-intro">
            <h2 data-reveal>Creating New Generation Talent Pool</h2>
          </section>
          <section className="about-content">
            <div className="about-content__inner">
              <div className="about-content__copy" data-reveal>
                <p>
                  ProAzure Academy is a learning institution committed to providing
                  quality education, practical knowledge, and
                  career-oriented training. We believe that education goes beyond textbooks
                  and classrooms. True learning comes from understanding concepts,
                  developing practical skills, exploring new opportunities, and applying
                  knowledge in real-world situations.
                </p>
                <p>
                  Our academy aims to create a supportive and engaging learning environment
                  where students can discover their potential, strengthen their abilities,
                  and prepare themselves for future opportunities. Through structured
                  learning programs, practical sessions, expert guidance, and continuous
                  improvement, we strive to make learning meaningful and effective.
                </p>
              </div>
              <div className="about-content__media" data-reveal>
                <img src={aboutImage} alt="ProAzure Academy learning environment" />
              </div>
            </div>
          </section>
          <section className="about-vision">
            <div className="about-vision__inner">
              <h2 data-reveal>Our Vision &amp; Mission</h2>
              <div className="about-vision__grid" data-reveal>
                <article className="about-vision__card">
                  <h3>Our Vision</h3>
                  <p>
                    To become a trusted platform that nurtures talent, encourages
                    innovation and empowers students to succeed in an evolving global
                    economy.
                  </p>
                </article>
                <article className="about-vision__card">
                  <h3>Our Mission</h3>
                  <p>
                    To deliver meaningful learning and development experiences that
                    connect education with industry needs, build practical skills and
                    create lasting opportunities for growth.
                  </p>
                </article>
              </div>
            </div>
          </section>
          <section className="about-info about-info--focus">
            <div className="about-info__inner">
              <h2 data-reveal>What We Focus On</h2>
              <div className="about-info__grid" data-reveal>
                <article className="about-info__card">
                  <span className="about-info__icon-wrap">
                    <QualityEducationIcon />
                  </span>
                  <h3>Quality Education</h3>
                  <p>Delivering structured and easy-to-understand learning experiences.</p>
                </article>
                <article className="about-info__card">
                  <span className="about-info__icon-wrap">
                    <PracticalLearningIcon />
                  </span>
                  <h3>Practical Learning</h3>
                  <p>Encouraging hands-on activities and real-world applications.</p>
                </article>
                <article className="about-info__card">
                  <span className="about-info__icon-wrap">
                    <CareerGuidanceIcon />
                  </span>
                  <h3>Career Guidance</h3>
                  <p>Supporting students in identifying opportunities and planning their careers.</p>
                </article>
                <article className="about-info__card">
                  <span className="about-info__icon-wrap">
                    <ContinuousImprovementIcon />
                  </span>
                  <h3>Continuous Improvement</h3>
                  <p>Promoting curiosity, creativity, and lifelong learning.</p>
                </article>
              </div>
            </div>
          </section>
          <section className="about-info about-info--why">
            <div className="about-info__inner">
              <h2 data-reveal>Why Choose ProAzure Academy?</h2>
              <p className="about-info__intro" data-reveal>
                At ProAzure Academy, we believe every student has the potential to achieve
                something meaningful. Our approach focuses on understanding individual
                learning needs and creating opportunities for continuous growth.
              </p>
              <ul className="about-info__list" data-reveal>
                <li>Student-focused learning environment.</li>
                <li>Practical and concept-based teaching approach.</li>
                <li>Career-oriented learning opportunities.</li>
                <li>Supportive academic guidance.</li>
                <li>Focus on innovation and modern learning methods.</li>
                <li>Commitment to continuous learning and development.</li>
              </ul>
            </div>
          </section>
        </main>
      )}
        {isHomePage && (
        <main className="home-page">
          <Hero />
          <section className="what-we-do" id="what-we-do">
            <div className="what-we-do__inner">
              <h2 data-reveal>What We Do</h2>
              <div className="what-we-do__grid" data-reveal>
                {whatWeDoCards.map(({ slug, icon, title }) => (
                  <button
                    type="button"
                    className={`what-we-do__card${
                      activeServiceSlug === slug ? ' what-we-do__card--active' : ''
                    }`}
                    key={slug}
                    ref={(node) => {
                      cardRefs.current[slug] = node
                    }}
                    onClick={() => setActiveServiceSlug(slug)}
                    aria-expanded={activeServiceSlug === slug}
                    aria-controls="what-we-do-detail"
                  >
                    <span className="what-we-do__card-icon" aria-hidden="true">
                      <ServiceIcon name={icon} />
                    </span>
                    <h3>{title}</h3>
                  </button>
                ))}
              </div>
              <div
                className={`what-we-do__detail${
                  activeWhatWeDo ? ' what-we-do__detail--open' : ''
                }`}
                id="what-we-do-detail"
                aria-live="polite"
                ref={detailRef}
              >
                {activeWhatWeDo && (
                  <>
                    <div className="what-we-do__detail-copy">
                      <span className="what-we-do__detail-eyebrow">What We Do</span>
                      <h3>{activeWhatWeDo.title}</h3>
                      <p>{activeWhatWeDo.description}</p>
                      <p>{activeWhatWeDo.details}</p>
                      <ul className="what-we-do__detail-list">
                        {activeWhatWeDo.highlights.map((highlight) => (
                          <li key={highlight}>{highlight}</li>
                        ))}
                      </ul>
                      <a className="what-we-do__detail-link" href={activeWhatWeDo.href}>
                        {activeWhatWeDoCard?.linkLabel}
                      </a>
                    </div>
                    <div className="what-we-do__detail-media">
                      <img src={activeWhatWeDo.image} alt={activeWhatWeDo.title} />
                    </div>
                  </>
                )}
              </div>
              <div className="what-we-do__mobile-list" data-reveal>
                {servicePages.map((service) => {
                  const card = whatWeDoCards.find((item) => item.slug === service.slug)
                  return (
                    <article className="what-we-do__mobile-card" key={service.slug}>
                      {service.image && (
                        <img
                          className="what-we-do__mobile-card-image"
                          src={service.image}
                          alt={service.title}
                        />
                      )}
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                      <a className="what-we-do__detail-link" href={serviceHref(service.slug)}>
                        {card?.linkLabel || 'Learn more'}
                      </a>
                    </article>
                  )
                })}
              </div>
            </div>
          </section>
          <section className="centers" id="centers">
            <div className="centers__inner">
              <h2 data-reveal>Our Centers of Excellence</h2>
              <div className="centers__intro" data-reveal>
                <h3>Learn. Innovate. Build.</h3>
                <p>
                  Industry-oriented learning environments designed around practical skills,
                  projects, and technology exploration.
                </p>
              </div>
              <div className="centers__grid">
                {centersOfExcellence.map(({ icon, title, description, tags }, index) => (
                  <article
                    className="centers__card"
                    key={title}
                    data-reveal
                    style={{ '--reveal-delay': `${index * 70}ms` }}
                  >
                    <span className="centers__card-icon" aria-hidden="true">
                      <ServiceIcon name={icon} />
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
          <section className="pathways" id="growth-pathways">
            <div className="pathways__inner">
              {growthPathways.map(
                ({ id, eyebrow, title, description, items, buttonLabel, href, image, imageAlt }) => (
                <article
                  className={`pathway${id === 'students' ? ' pathway--text-first' : ' pathway--colleges'}`}
                  key={id}
                  data-reveal
                >
                  <div className="pathway__media" aria-hidden={image ? undefined : 'true'}>
                    {image ? (
                      <img className="pathway__image" src={image} alt={imageAlt} />
                    ) : (
                      <div className="pathway__placeholder">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <circle cx="8.5" cy="9" r="1.5" />
                          <path d="m4 17 5-5 4 4 3-3 4 4" />
                        </svg>
                        <span>Image Placeholder</span>
                      </div>
                    )}
                  </div>
                  <div className="pathway__content">
                    <p className="pathway__eyebrow">{eyebrow}</p>
                    <h2>{title}</h2>
                    {description && <p className="pathway__description">{description}</p>}
                    <ul className="pathway__list">
                      {items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                    <a className="pathway__button" href={href}>
                      {buttonLabel} <span aria-hidden="true">→</span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="impact" id="impact">
            <div className="impact__inner">
              <h2 data-reveal>Our Impact</h2>
              <div className="impact__grid">
                {impactStats.map((stat, index) => (
                  <ImpactCard
                    key={stat.title}
                    {...stat}
                    href={servicePages.find((service) => service.title === stat.title)?.href}
                    data-reveal
                    style={{ '--reveal-delay': `${index * 70}ms` }}
                  />
                ))}
              </div>
            </div>
          </section>
          <section className="roles" id="roles">
            <div className="roles__inner">
              <h2 data-reveal>Select Your Role</h2>
              <p className="roles__intro" data-reveal>
                ProAzure Academy works with institutions, faculty, and students across India
                to help students become technology innovators and leaders.
              </p>
              <div className="roles__grid">
                {roles.map(({ title, description, href, image, imageShape, buttonLabel }, index) => (
                  <article
                    className="roles__card"
                    key={title}
                    data-reveal
                    style={{ '--reveal-delay': `${index * 90}ms` }}
                  >
                    {image && (
                      <span
                        className={`roles__image-wrap${
                          imageShape === 'rectangle' ? ' roles__image-wrap--rectangle' : ''
                        }`}
                      >
                        <img src={image} alt={`${title} illustration`} />
                      </span>
                    )}
                    <h3>{title}</h3>
                    <p>{description}</p>
                    <a className="roles__button" href={href}>
                      {buttonLabel} <span aria-hidden="true">&rarr;</span>
                    </a>
                  </article>
                ))}
              </div>
            </div>
          </section>
        </main>
      )}
      {!isLoginPage &&
        !isPendingApprovalPage &&
        !isForgotPasswordPage &&
        !isResetPasswordPage &&
        !isVerifyEmailPage && <Footer />}
    </>
  )
}

