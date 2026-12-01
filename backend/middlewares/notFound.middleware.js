export function apiNotFound(req, res) {
  res.status(404).json({ error: 'Route not found.' })
}
