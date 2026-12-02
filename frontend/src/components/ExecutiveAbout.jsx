function renderParts(text) {
  const parts = []
  const pattern = /\*\*([\s\S]+?)\*\*/g
  let lastIndex = 0
  let match

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) parts.push(text.slice(lastIndex, match.index))
    parts.push({ bold: true, value: match[1] })
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex))

  return parts.map((part, index) => {
    if (typeof part === 'string') return part
    return <strong key={`bold-${index}`}>{part.value}</strong>
  })
}

export default function ExecutiveAbout({ text = '', className = '' }) {
  const value = String(text || '')
  if (!value.trim()) return null

  return (
    <div className={`executive-about${className ? ` ${className}` : ''}`}>
      {renderParts(value)}
    </div>
  )
}
