import { useEffect, useState } from 'react'
import slide1 from '../assets/slide1.jpg'
import slide2 from '../assets/slide2.jpg'
import slide3 from '../assets/slide3.jpg'
import slide4 from '../assets/slide4.jpg'

const slides = [slide1, slide2, slide3, slide4]
const SLIDE_DURATION = 6000

export default function Hero() {
  const [active, setActive] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setActive((current) => (current + 1) % slides.length)
    }, SLIDE_DURATION)
    return () => clearInterval(timer)
  }, [])

  return (
    <section className="hero" aria-label="Introduction">
      <div className="hero__media" aria-hidden="true">
        {slides.map((slide, index) => (
          <div
            key={slide}
            className={`hero__slide${index === active ? ' hero__slide--active' : ''}`}
          >
            <img src={slide} alt="" />
          </div>
        ))}
      </div>
      <div className="hero__overlay" aria-hidden="true" />

      <div className="hero__content">
        <p className="hero__eyebrow">ProAzure Academy</p>
        <h1>Bridging Education and Industry Through Technology.</h1>
        <p className="hero__text">
          Empowering colleges and students with Centers of Excellence, hands-on technology
          training, faculty development, and meaningful industry interaction.
        </p>
        <div className="hero__actions">
          <a className="hero__button hero__button--primary" href="/contact">
            Partner with ProAzure
          </a>
          <a className="hero__button hero__button--secondary" href="/centers-of-excellence">
            Explore Our CoEs
          </a>
        </div>
      </div>
      <div className="hero__dots" role="group" aria-label="Choose background slide">
        {slides.map((slide, index) => (
          <button
            key={slide}
            type="button"
            className={`hero__dot${index === active ? ' hero__dot--active' : ''}`}
            aria-label={`Show slide ${index + 1}`}
            aria-pressed={index === active}
            onClick={() => setActive(index)}
          />
        ))}
      </div>
    </section>
  )
}
