export const CONTENT_PAGE_SIZE = 50

export interface ContentCursor {
  createdAt: string
  id: string
  authorIsPremium?: boolean
}

export interface ContentPage<T> {
  items: T[]
  nextCursor: ContentCursor | null
}

export interface ContentOrderRow {
  id: string
  created_at: string
  author_is_premium?: boolean | null
}

const SAFE_CURSOR_ID = /^[A-Za-z0-9._~-]{1,128}$/

export function parseContentCursor(value: unknown, premiumFirst = false): ContentCursor | null {
  if (value == null) return null
  if (typeof value !== 'object') throw new Error('Некорректный курсор страницы.')

  const raw = value as Record<string, unknown>
  if (typeof raw.createdAt !== 'string' || typeof raw.id !== 'string' || !SAFE_CURSOR_ID.test(raw.id)) {
    throw new Error('Некорректный курсор страницы.')
  }
  const timestamp = new Date(raw.createdAt)
  if (!Number.isFinite(timestamp.getTime())) throw new Error('Некорректный курсор страницы.')
  if (premiumFirst && typeof raw.authorIsPremium !== 'boolean') {
    throw new Error('Некорректный курсор страницы.')
  }

  return {
    createdAt: timestamp.toISOString(),
    id: raw.id,
    ...(premiumFirst ? { authorIsPremium: raw.authorIsPremium as boolean } : {})
  }
}

export function contentCursorFilter(cursor: ContentCursor, premiumFirst = false): string {
  const timestamp = cursor.createdAt
  if (!premiumFirst) {
    return `created_at.lt.${timestamp},and(created_at.eq.${timestamp},id.lt.${cursor.id})`
  }

  const premium = cursor.authorIsPremium === true
  const sameGroup =
    `and(author_is_premium.eq.${premium},created_at.lt.${timestamp}),` +
    `and(author_is_premium.eq.${premium},created_at.eq.${timestamp},id.lt.${cursor.id})`
  return premium ? `${sameGroup},author_is_premium.eq.false` : sameGroup
}

export function contentPageFromRows<TRow extends ContentOrderRow, TItem>(
  rows: TRow[],
  map: (row: TRow) => TItem,
  premiumFirst = false
): ContentPage<TItem> {
  const pageRows = rows.slice(0, CONTENT_PAGE_SIZE)
  const last = pageRows.at(-1)
  const nextCursor = rows.length > CONTENT_PAGE_SIZE && last
    ? {
        createdAt: new Date(last.created_at).toISOString(),
        id: last.id,
        ...(premiumFirst ? { authorIsPremium: last.author_is_premium === true } : {})
      }
    : null
  return { items: pageRows.map(map), nextCursor }
}

export function isAfterContentCursor(
  row: ContentOrderRow,
  cursor: ContentCursor,
  premiumFirst = false
): boolean {
  if (premiumFirst) {
    const rowPremium = row.author_is_premium === true
    const cursorPremium = cursor.authorIsPremium === true
    if (rowPremium !== cursorPremium) return cursorPremium && !rowPremium
  }
  if (row.created_at !== cursor.createdAt) return row.created_at < cursor.createdAt
  return row.id < cursor.id
}
