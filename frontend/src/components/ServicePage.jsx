import { Fragment } from 'react'
import AboutHero, { aboutImage } from './AboutHero.jsx'

function OfferItems({ items, variant }) {
  if (typeof items[0] === 'object') {
    return (
      <div className={`training-offer__cards training-offer__cards--${variant}`}>
        {items.map(({ title, description }) => (
          <article className="training-offer__card" key={title}>
            <h4>{title}</h4>
            <p>{description}</p>
          </article>
        ))}
      </div>
    )
  }

  return (
    <ul className="training-offer__formats">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  )
}

function OfferSteps({ items }) {
  return (
    <ol className="training-offer__steps">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ol>
  )
}

function OfferTable({ headers, rows }) {
  return (
    <div className="training-offer__table">
      <table>
        <thead>
          <tr>
            <th>{headers[0]}</th>
            <th>{headers[1]}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, title, description, tags }, index) => (
            <tr key={key}>
              <td className="training-offer__domain" data-label={headers[0]}>
                <div className="training-offer__title-cell">
                  <span className="training-offer__index">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="training-offer__title">{title}</span>
                </div>
              </td>
              <td className="training-offer__topics" data-label={headers[1]}>
                {tags ? (
                  <ul className="training-offer__topic-list">
                    {tags.map((tag) => (
                      <li className="training-offer__topic-pill" key={tag}>
                        {tag}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="training-offer__description">{description}</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ServiceOffer({ offer }) {
  const [first, ...rest] = offer.sections

  const offerTable = first.domains
    ? {
        headers: ['Domain', 'Training topics'],
        rows: first.domains.map(({ domain, topics }) => ({
          key: domain,
          title: domain,
          tags: topics
            .split(',')
            .map((topic) => topic.trim())
            .filter(Boolean),
        })),
      }
    : first.table && first.items
      ? {
          headers: ['Programme', 'Description'],
          rows: first.items.map(({ title, description }) => ({
            key: title,
            title,
            description,
          })),
        }
      : null

  return (
    <section className="training-offer">
      <div className="training-offer__inner">
        <span className="ic-section__eyebrow">Key Offerings</span>
        <h2>{first.heading}</h2>
        {first.lead && <p className="training-offer__lead">{first.lead}</p>}
        {offerTable && <OfferTable headers={offerTable.headers} rows={offerTable.rows} />}
        {first.items && !first.table && <OfferItems items={first.items} variant={1} />}

        {rest.map((section, index) => (
          <Fragment key={section.heading}>
            <h3 className="training-offer__heading">{section.heading}</h3>
            {section.flow ? (
              <OfferSteps items={section.items} />
            ) : (
              <OfferItems items={section.items} variant={index + 2} />
            )}
          </Fragment>
        ))}
      </div>
    </section>
  )
}

export default function ServicePage({ service }) {
  const intro = service.intro?.length ? service.intro : [service.description]

  return (
    <main className="program-page service-page">
      <AboutHero title={service.title} label={service.title} image={aboutImage} />
      <section className="coe-intro">
        <div className="coe-intro__inner" data-reveal>
          <article className="pillar-row coe-intro-card">
            <div className="coe-intro-card__header">
              <span className="coe-intro__eyebrow">Our Services</span>
              <h2>{service.title}</h2>
            </div>
            <div className="pillar-row__copy">
              {intro.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <div className="pillar-row__media">
              <img src={service.image} alt={service.title} />
            </div>
          </article>
        </div>
      </section>
      {service.offer ? (
        <ServiceOffer offer={service.offer} />
      ) : service.hideFramework ? null : (
        <>
          <section className="program-framework">
            <div className="program-framework__inner">
              <h2>ProAzure Academy {service.title} Framework</h2>
              <div
                className="program-framework__placeholder"
                role="img"
                aria-label={`${service.title} framework image coming soon`}
              >
                <span>Image Placeholder</span>
                <p>Coming Soon</p>
              </div>
            </div>
          </section>
          <section className="program-table-section">
            <div className="program-table-section__inner">
              <div className="program-detail__list-heading">
                <h2>List of {service.title} Programs</h2>
              </div>
              <div className="program-table">
                <table>
                  <thead>
                    <tr>
                      <th>Sr.No</th>
                      <th>Program Name</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td colSpan={3}>
                        <div className="program-table__empty" role="status">
                          <strong>No programs added yet</strong>
                          <span>Program details will appear here once they are available.</span>
                        </div>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      )}
      {service.journey?.steps?.length ? (
        <section className="ic-section ic-process">
          <div className="ic-section__inner">
            <span className="ic-section__eyebrow">How We Work</span>
            <h2>{service.journey.heading}</h2>
            <ol
              className={`ic-process__rail${
                service.journey.steps.length > 6 ? ' ic-process__rail--compact' : ''
              }${service.journey.steps.length === 5 ? ' ic-process__rail--five' : ''}`}
              style={{ '--ic-steps': service.journey.steps.length }}
            >
              {service.journey.steps.map((step, index) => (
                <li key={step}>
                  <span className="ic-step__number">{String(index + 1).padStart(2, '0')}</span>
                  <div className="ic-step__card">
                    <h3>{step}</h3>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}
      {service.placement ? (
        <section className="ic-section achievements-section">
          <div className="ic-section__inner">
            <span className="ic-section__eyebrow">Placements</span>
            <h2>Student Placement &amp; Career Destinations</h2>
            <div className="achievements-empty" role="status">
              <strong>No placements added yet</strong>
              <p>Placement and career destination details will appear here once they are published.</p>
            </div>
          </div>
        </section>
      ) : null}
      {service.achievements ? (
        <section className="ic-section achievements-section">
          <div className="ic-section__inner">
            <span className="ic-section__eyebrow">Recognition</span>
            <h2>Student Achievements &amp; Recognitions</h2>
            <div className="achievements-empty" role="status">
              <strong>No achievements added yet</strong>
              <p>Achievements and recognitions will appear here once they are published.</p>
            </div>
          </div>
        </section>
      ) : null}
    </main>
  )
}
