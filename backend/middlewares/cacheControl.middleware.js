// Adds a short browser-only cache lifetime to public GET reads, so repeat page
// loads skip a network round trip. Requests that carry auth headers or cookies
// (admin panels, signed-in portals) are never cached.
export function publicReadCache(maxAgeSeconds = 30) {
  const parsed = Number(maxAgeSeconds)
  const seconds = Number.isFinite(parsed) && parsed >= 0 ? parsed : 30

  return function cacheControl(req, res, next) {
    res.setHeader('Vary', 'Authorization, Cookie')
    if (req.method === 'GET' && !req.get('authorization') && !req.get('cookie')) {
      res.setHeader(
        'Cache-Control',
        `private, max-age=${seconds}, stale-while-revalidate=${seconds * 2}`,
      )
    } else {
      res.setHeader('Cache-Control', 'no-store')
    }
    next()
  }
}

export default publicReadCache
