import aboutImage from '../assets/slide4.jpg'

export { aboutImage }

export default function AboutHero({
  image = aboutImage,
  title = 'About ProAzure Academy',
  label = title,
  description = [],
}) {
  const paragraphs = Array.isArray(description)
    ? description.filter(Boolean)
    : description
      ? [description]
      : []

  return (
    <section className={`about-hero${paragraphs.length ? ' about-hero--with-description' : ''}`} aria-label={label}>
      <img className="about-hero__image" src={image} alt="" />
      <div className="about-hero__content">
        <h1 data-reveal>{title}</h1>
        {paragraphs.length > 0 && (
          <div className="about-hero__description">
            {paragraphs.map((paragraph, index) => (
              <p key={index} data-reveal>{paragraph}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
