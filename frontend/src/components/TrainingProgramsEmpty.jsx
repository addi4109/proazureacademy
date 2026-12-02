export default function TrainingProgramsEmpty() {
  return (
    <section className="training-programs-section" role="status">
      <div className="training-programs-empty">
        <span className="training-programs-empty__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 8.5 12 4l9 4.5-9 4.5-9-4.5Z" />
            <path d="M7 10.5V15c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5v-4.5" />
            <path d="M21 8.5V14" />
          </svg>
        </span>
        <span className="training-programs-empty__eyebrow">Training Programs</span>
        <h2>No training programs are available yet</h2>
        <p>
          We are currently curating learning opportunities for your account. Once a program is
          published, it will appear here and you will receive a dashboard notification.
        </p>
        <p>This section is under construction. Please check back soon.</p>
      </div>
    </section>
  )
}
