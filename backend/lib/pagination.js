const MAX_LIMIT = 200

// Read optional paging from the query string. No `limit` means "send everything",
// so existing clients keep their current behavior.
export function readPaging(query) {
  const rawLimit = Number.parseInt(String(query?.limit ?? ''), 10)
  if (!Number.isFinite(rawLimit) || rawLimit <= 0) return null

  const limit = Math.min(rawLimit, MAX_LIMIT)
  const rawPage = Number.parseInt(String(query?.page ?? '1'), 10)
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1

  return { page, limit, offset: (page - 1) * limit }
}

export function paginate(items, paging) {
  const list = Array.isArray(items) ? items : []
  if (!paging) return { items: list, pagination: null }

  const total = list.length
  const pageItems = list.slice(paging.offset, paging.offset + paging.limit)

  return {
    items: pageItems,
    pagination: {
      page: paging.page,
      limit: paging.limit,
      total,
      hasMore: paging.offset + pageItems.length < total,
    },
  }
}
