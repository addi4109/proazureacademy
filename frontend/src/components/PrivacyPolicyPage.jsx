import AboutHero, { aboutImage } from './AboutHero.jsx'

const privacySections = [
  {
    title: 'Introduction',
    paragraphs: [
      'ProAzure Academy respects your privacy and is committed to protecting the information you share with us. This Privacy Policy explains how we collect, use, store, and protect information when you use our website, enquiry forms, registration forms, and learning portals.',
      'By using our website and services, you agree to the practices described in this policy.',
    ],
  },
  {
    title: 'Information We Collect',
    paragraphs: [
      'We may collect personal information that you provide directly, such as your name, email address, phone number, institution or organization name, role, profile details, course enrollment information, and messages submitted through enquiry or contact forms.',
      'We may also collect basic technical information such as browser type, device information, pages visited, and interaction data to improve website performance and user experience.',
    ],
  },
  {
    title: 'How We Use Your Information',
    paragraphs: [
      'We use collected information to respond to enquiries, register and manage user accounts, approve institutional and faculty access, deliver training programs, track course progress, issue certificates, communicate updates, and improve our content and services.',
      'We do not sell your personal information. We only use your information for legitimate educational, administrative, and operational purposes.',
    ],
  },
  {
    title: 'Sharing and Disclosure',
    paragraphs: [
      'We may share information with authorized ProAzure Academy team members who need it to provide services, and with trusted service providers that support hosting, communication, storage, or platform operations.',
      'We may disclose information when required by law or to protect the rights, safety, and integrity of ProAzure Academy, our users, or our services.',
    ],
  },
  {
    title: 'Data Security',
    paragraphs: [
      'We use reasonable technical and organizational measures to protect personal information against unauthorized access, loss, misuse, or disclosure. Access to user information is restricted to authorized personnel and service providers.',
      'While we work to protect your information, no online system can guarantee complete security. You are responsible for keeping your account credentials confidential.',
    ],
  },
  {
    title: 'Your Choices and Rights',
    paragraphs: [
      'You may request access to, correction of, or deletion of your personal information by contacting us. You may also withdraw consent for communications where applicable.',
      'Some information may be retained where required for legal, administrative, academic, or security purposes.',
    ],
  },
  {
    title: 'Cookies and Analytics',
    paragraphs: [
      'Our website may use cookies or similar technologies to support essential functionality and understand how visitors use the site. You can control cookies through your browser settings.',
    ],
  },
  {
    title: 'Third-Party Links',
    paragraphs: [
      'Our website may contain links to third-party websites or services. We are not responsible for the privacy practices or content of those external sites. Please review their privacy policies before sharing information.',
    ],
  },
  {
    title: 'Children’s Privacy',
    paragraphs: [
      'Our services are not intended for children below the age of 13. We do not knowingly collect personal information from children without appropriate consent or institutional authorization.',
    ],
  },
  {
    title: 'Updates to This Policy',
    paragraphs: [
      'We may update this Privacy Policy from time to time to reflect changes in our services, technology, or legal requirements. The updated policy will be posted on this page with a revised date.',
    ],
  },
  {
    title: 'Contact Us',
    paragraphs: [
      'If you have questions about this Privacy Policy or wish to make a privacy-related request, contact us at proazureacademy@gmail.com.',
    ],
  },
]

export default function PrivacyPolicyPage() {
  return (
    <main className="legal-page">
      <AboutHero
        title="Privacy Policy"
        label="Privacy Policy"
        image={aboutImage}
      />

      <section className="legal-page__intro">
        <div className="legal-page__inner">
          <p className="legal-page__date">Last updated: 28 November 2026</p>
          <p>
            This Privacy Policy explains how ProAzure Academy handles personal information
            across our website, enquiry forms, registration flows, and learning portals.
          </p>
        </div>
      </section>

      <section className="legal-page__content">
        <div className="legal-page__inner">
          {privacySections.map(({ title, paragraphs }, index) => (
            <article className="legal-section" key={title}>
              <h2>
                <span>{String(index + 1).padStart(2, '0')}</span>
                {title}
              </h2>
              {paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </article>
          ))}
        </div>
      </section>
    </main>
  )
}
