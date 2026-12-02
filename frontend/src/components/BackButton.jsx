const backButtonStyle = {
  position: 'fixed',
  top: '1rem',
  left: '1rem',
  zIndex: 1000,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '44px',
  height: '44px',
  padding: 0,
  border: '1.5px solid currentColor',
  borderRadius: '50%',
  background: 'transparent',
  color: '#102B50',
  cursor: 'pointer',
  textDecoration: 'none',
  filter: 'drop-shadow(0 0 2px rgba(255, 255, 255, 0.95)) drop-shadow(0 1px 3px rgba(0, 0, 0, 0.35))',
}

export default function BackButton() {
  return (
    <a href="/" aria-label="Back to home" title="Back to home" style={backButtonStyle}>
      <svg
        viewBox="0 0 24 24"
        width="24"
        height="24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M19 12H5M12 19l-7-7 7-7" />
      </svg>
    </a>
  )
}
