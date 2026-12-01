import footerLogo from '../assets/Proazure Academy Logo.webp'

const adminPortalUrl = (import.meta.env.VITE_ADMIN_PORTAL_URL || '').replace(/\/+$/, '')

function adminLoginHref() {
  return '/admin/login'
}

const footerColumns = [
  {
    title: 'About Us',
    links: [
      { label: 'About ProAzure Academy', href: '/about/ict-academy' },
      { label: 'Executive Team', href: '/about/executive-team' },
      { label: 'Technology Ecosystem', href: '/about/corporate-partners' },
      { label: '6 Core Pillars', href: '/about/6-core-pillars' },
      { label: 'University Partner', href: '/about/nodal-universities' },
    ],
  },
  {
    title: 'Initiatives',
    links: [
      { label: 'Faculty Excellence & Development', href: '/initiatives/faculty-development' },
      { label: 'Entrepreneurship & Innovation', href: '/initiatives/entrepreneurship-development' },
      { label: 'Research, Innovation & Publications', href: '/initiatives/research-and-publications' },
      { label: 'Digital Literacy & Transformation', href: '/initiatives/digital-empowerment' },
      { label: 'Industry-Institute Collaboration', href: '/initiatives/industry-institute-interaction' },
    ],
  },
  {
    title: 'Explore',
    links: [
      { label: 'Events & Awards', href: '/services/events-and-awards' },
      { label: 'Publications', href: '/services/publications' },
      { label: 'Workshops', href: '/services/workshops' },
      { label: 'Tender', href: '/services/tender' },
      { label: 'Contact', href: '/contact' },
    ],
  },
]

const socialLinks = [
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <circle cx="12" cy="12" r="4" />
        <line x1="17.5" y1="6.5" x2="17.5" y2="6.5" />
      </svg>
    ),
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M22 12a10 10 0 1 0-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.44 2.89h-2.34v6.99A10 10 0 0 0 22 12Z" />
      </svg>
    ),
  },
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/',
    icon: (
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.41v1.56h.05a3.74 3.74 0 0 1 3.37-1.85c3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.55V9h3.57v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
      </svg>
    ),
  },
]

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner">
        <div className="footer__brand">
          <a className="footer-brand__logo-link" href="/" aria-label="ProAzure Academy home">
            <img className="footer-brand__logo" src={footerLogo} alt="ProAzure Academy logo" />
          </a>
          <p>
            Building a skilled, future-ready India through education, innovation and
            industry collaboration.
          </p>
          <div className="footer__socials" aria-label="Social media">
            {socialLinks.map(({ label, href, icon }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                title={label}
              >
                {icon}
              </a>
            ))}
          </div>
        </div>

        {footerColumns.map(({ title, links }) => (
          <div className="footer__column" key={title}>
            <h3>{title}</h3>
            <ul>
              {links.map(({ label, href }) => (
                <li key={label}>
                  <a href={href}>{label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="footer__bottom">
        <span>© {new Date().getFullYear()} ProAzure Academy. All rights reserved.</span>
        <span className="footer__credit">Built and managed by Aditya Sawant</span>
        <nav aria-label="Footer quick links">
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
          <a href="/privacy-policy">Privacy Policy</a>
          <a href="/news">News</a>
          <a href={adminLoginHref()}>Admin Login</a>
        </nav>
      </div>
    </footer>
  )
}
