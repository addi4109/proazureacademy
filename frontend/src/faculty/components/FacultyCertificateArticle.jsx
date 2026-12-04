import certificateLogo from '../assets/Proazure Academy Logo.png'
import headOfAcademySignature from '../../portal/assets/Head of Academy.png'
import ceoSignature from '../../portal/assets/CEO.png'

function formatIssueDate(issuedAt) {
  if (!issuedAt) return '—'

  const date = new Date(issuedAt)
  if (Number.isNaN(date.getTime())) return '—'

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })
}

export default function FacultyCertificateArticle({ certificate }) {
  return (
    <article className="app-certificate app-certificate--faculty">
      <span className="app-certificate__corner app-certificate__corner--top" />
      <span className="app-certificate__corner app-certificate__corner--bottom" />

      <header className="app-certificate__header">
        <img src={certificateLogo} alt="ProAzure Academy" />
      </header>

      <section className="app-certificate__body">
        <p className="app-certificate__eyebrow">ProAzure Academy · Faculty Development</p>
        <h1>Faculty Certificate of Completion</h1>
        <p className="app-certificate__presentation">This certificate is proudly presented to</p>
        <h2>{certificate.learnerName}</h2>
        <p className="app-certificate__completion-text">
          for successfully completing all chapters and requirements of the faculty development program
        </p>
        <h3>{certificate.courseTitle}</h3>

        <div className="app-certificate__meta">
          <div>
            <span>Certificate ID</span>
            <strong>{certificate.certificateNumber}</strong>
          </div>
          <div>
            <span>Date of Issue</span>
            <strong>{formatIssueDate(certificate.issuedAt)}</strong>
          </div>
          <div>
            <span>Program Completion</span>
            <strong>100%</strong>
          </div>
        </div>

        <div className="app-certificate__signatures">
          <div className="app-certificate__signature">
            <img
              className="app-certificate__signature-image"
              src={headOfAcademySignature}
              alt="Head of Academy signature"
            />
            <span className="app-certificate__signature-name">Ms. Mohini Arkas</span>
            <strong>Head of Academy</strong>
          </div>

          <div className="app-certificate__signature">
            <img
              className="app-certificate__signature-image"
              src={ceoSignature}
              alt="CEO signature"
            />
            <span className="app-certificate__signature-name">Mr. Bapu Arkas</span>
            <strong>CEO</strong>
          </div>
        </div>
      </section>

      <footer className="app-certificate__footer">
        <span>proazureacademy@gmail.com</span>
        <div className="app-certificate__footer-center">
          <p className="app-certificate__verification">
            Verify this certificate with ProAzure Academy using Certificate ID{' '}
            <strong>{certificate.certificateNumber}</strong>.
          </p>
        </div>
        <span>Pune, Maharashtra, India</span>
      </footer>
    </article>
  )
}