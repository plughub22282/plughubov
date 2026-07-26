import { describe, expect, it } from 'vitest'
import {
  CONTENT_PAGE_SIZE,
  contentCursorFilter,
  contentPageFromRows,
  isAfterContentCursor,
  parseContentCursor,
  type ContentOrderRow
} from '../../src/main/content-pagination'

function sorted(rows: ContentOrderRow[], premiumFirst = false): ContentOrderRow[] {
  return [...rows].sort((left, right) => {
    if (premiumFirst) {
      const premiumDiff = Number(right.author_is_premium === true) - Number(left.author_is_premium === true)
      if (premiumDiff !== 0) return premiumDiff
    }
    return right.created_at.localeCompare(left.created_at) || right.id.localeCompare(left.id)
  })
}

describe('курсорная пагинация контента', () => {
  it('не дублирует и не пропускает строки при вставке между страницами', () => {
    const original = sorted(Array.from({ length: 120 }, (_, index) => ({
      id: `id-${String(119 - index).padStart(3, '0')}`,
      created_at: `2026-07-25T12:${String(Math.floor(index / 2)).padStart(2, '0')}:00.000Z`
    })))
    const first = contentPageFromRows(original.slice(0, CONTENT_PAGE_SIZE + 1), (row) => row)
    expect(first.nextCursor).not.toBeNull()

    const inserted = {
      id: 'id-new',
      created_at: '2026-07-26T00:00:00.000Z'
    }
    const changed = sorted([inserted, ...original])
    const remaining = changed.filter((row) => isAfterContentCursor(row, first.nextCursor!))
    const second = contentPageFromRows(remaining.slice(0, CONTENT_PAGE_SIZE + 1), (row) => row)
    const combinedIds = [...first.items, ...second.items].map((row) => row.id)

    expect(new Set(combinedIds).size).toBe(CONTENT_PAGE_SIZE * 2)
    expect(combinedIds).toEqual(original.slice(0, CONTENT_PAGE_SIZE * 2).map((row) => row.id))
  })

  it('сохраняет premium-группу в курсоре битов', () => {
    const rows = sorted(Array.from({ length: 70 }, (_, index) => ({
      id: `beat-${String(index).padStart(3, '0')}`,
      created_at: `2026-07-25T12:${String(index).padStart(2, '0')}:00.000Z`,
      author_is_premium: index < 25
    })), true)
    const first = contentPageFromRows(rows.slice(0, CONTENT_PAGE_SIZE + 1), (row) => row, true)
    const remaining = rows.filter((row) => isAfterContentCursor(row, first.nextCursor!, true))

    expect(first.nextCursor?.authorIsPremium).toBe(false)
    expect(remaining.map((row) => row.id)).toEqual(rows.slice(CONTENT_PAGE_SIZE).map((row) => row.id))
  })

  it('строит фильтры PostgREST по полному составному ключу', () => {
    const cursor = parseContentCursor({
      createdAt: '2026-07-25T12:00:00.000Z',
      id: 'row-42'
    })!
    expect(contentCursorFilter(cursor)).toBe(
      'created_at.lt.2026-07-25T12:00:00.000Z,and(created_at.eq.2026-07-25T12:00:00.000Z,id.lt.row-42)'
    )

    const beatCursor = { ...cursor, authorIsPremium: true }
    expect(contentCursorFilter(beatCursor, true)).toContain('author_is_premium.eq.false')
    expect(contentCursorFilter(beatCursor, true)).toContain('id.lt.row-42')
  })

  it('отклоняет курсор с небезопасным id или без premium-признака битов', () => {
    expect(() => parseContentCursor({
      createdAt: '2026-07-25T12:00:00.000Z',
      id: 'x),kind.eq.beat'
    })).toThrow('Некорректный курсор страницы.')
    expect(() => parseContentCursor({
      createdAt: '2026-07-25T12:00:00.000Z',
      id: 'beat-1'
    }, true)).toThrow('Некорректный курсор страницы.')
  })
})
