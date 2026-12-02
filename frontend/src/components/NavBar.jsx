import { useEffect, useState } from 'react'
import proazureLogo from '../assets/Proazure Academy Logo.webp'
import { servicePages } from '../lib/servicePages.js'

const aboutLinks = [
  { label: 'About ProAzure Academy', href: '/about/ict-academy' },
  { label: 'Executive Team', href: '/about/executive-team' },
  { label: 'Technology Ecosystem', href: '/about/corporate-partners' },
  { label: 'Institute Partner', href: '/about/institute-partner' },
  { label: '6 Core Pillars', href: '/about/6-core-pillars' },
  { label: 'ProAzure Academy Reach', href: '/about/ict-academy-reach' },
  { label: 'News & Press Releases', href: '/about/news-and-press-releases' },
  { label: 'Awards & Certificates', href: '/about/awards-and-certificates' },
]

const serviceLinks = servicePages
  .filter(({ slug }) => slug !== 'institute-collaboration')
  .map(({ title, href }) => ({ label: title, href }))

const navLinks = [
  { label: 'Home', href: '/' },
  { label: 'About Us', href: '/about', children: aboutLinks },
  { label: 'Services', href: '/services', children: serviceLinks },
  { label: 'Centers of Excellence', href: '/centers-of-excellence' },
  { label: 'Institute Collaboration', href: '/institute-collaboration' },
  { label: 'Contact', href: '/contact' },
]

export default function NavBar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState(null)

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpenDropdown(null)
        setMenuOpen(false)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  const closeMenus = () => {
    setOpenDropdown(null)
    setMenuOpen(false)
  }

  const renderLink = ({ label: childLabel, href: childHref }) => (
    <li key={childLabel}>
      <a href={childHref} onClick={closeMenus}>
        {childLabel}
      </a>
    </li>
  )

  return (
    <nav className="navbar" aria-label="Main navigation">
      <div className="navbar__inner">
        <a className="navbar__brand" href="/" aria-label="ProAzure Academy home">
          <img className="navbar__brand-logo" src={proazureLogo} alt="ProAzure Academy" />
        </a>

        <button
          className={`navbar__toggle${menuOpen ? ' navbar__toggle--open' : ''}`}
          type="button"
          aria-label="Toggle navigation"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>

        <ul className={`navbar__links${menuOpen ? ' navbar__links--open' : ''}`}>
          {navLinks.map(({ label, href, children }) => {
            const isOpen = children && openDropdown === label
            const currentPath = window.location.pathname.replace(/\/$/, '') || '/'
            const itemPath = href.replace(/\/$/, '') || '/'
            const isActive =
              itemPath === '/'
                ? currentPath === '/'
                : currentPath === itemPath || currentPath.startsWith(`${itemPath}/`)
            return (
              <li
                key={label}
                className={children ? 'navbar__item--dropdown' : undefined}
                onMouseEnter={children ? () => setOpenDropdown(label) : undefined}
                onMouseLeave={children ? () => setOpenDropdown(null) : undefined}
              >
                {children ? (
                  <>
                    <button
                      className={`navbar__dropdown-toggle${isActive ? ' navbar__link--active' : ''}`}
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={Boolean(isOpen)}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setOpenDropdown(isOpen ? null : label)}
                    >
                      {label}
                      <svg
                        className={`navbar__caret${isOpen ? ' navbar__caret--open' : ''}`}
                        viewBox="0 0 12 12"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M2 4.5 6 8.5l4-4" />
                      </svg>
                    </button>
                    <ul
                      className={`navbar__dropdown${isOpen ? ' navbar__dropdown--open' : ''}`}
                    >
                      {children.map(renderLink)}
                    </ul>
                  </>
                ) : (
                  <a
                    className={isActive ? 'navbar__link--active' : undefined}
                    href={href}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={closeMenus}
                  >
                    {label}
                  </a>
                )}
              </li>
            )
          })}
          <li className="navbar__actions">
            <a className="navbar__button navbar__button--login" href="/login">
              Login
            </a>
            <a className="navbar__button navbar__button--register" href="/register">
              Register
            </a>
          </li>
        </ul>
      </div>
    </nav>
  )
}
