import { useState, useEffect } from 'react'

const imageModules = import.meta.glob('../../img/*', { eager: true })

const excludedImages = new Set([
  'faculty-devlopment.jpg',
  'Industry-Institute-Interaction.jpeg',
])

export const authImages = Object.entries(imageModules)
  .filter(([path]) => !excludedImages.has(path.split('/').pop()))
  .map(([, module]) => module?.default)
  .filter(Boolean)

export function useRotatingImage(images = authImages, intervalMs = 5000) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (!Array.isArray(images) || images.length <= 1) return undefined
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % images.length)
    }, intervalMs)
    return () => window.clearInterval(timer)
  }, [images, intervalMs])

  if (!Array.isArray(images) || images.length === 0) return ''
  return images[index % images.length]
}