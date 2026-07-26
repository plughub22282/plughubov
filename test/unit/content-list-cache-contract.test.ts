import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const source = readFileSync(resolve('src/main/index.ts'), 'utf8')

function between(start: string, end: string): string {
  const startIndex = source.indexOf(start)
  const endIndex = source.indexOf(end, startIndex + start.length)
  if (startIndex < 0 || endIndex < 0) throw new Error(`Не найден участок ${start} … ${end}.`)
  return source.slice(startIndex, endIndex)
}

describe('контракт кеша списков', () => {
  it('инвалидирует кеш после подтверждённых мутаций контента', () => {
    expect(between("'catalog:upload'", "'plugins:upload'")).toMatch(
      /if \(insertError\) throw insertError[\s\S]*invalidateCatalogLists\(\)/
    )
    expect(between("'community:upload'", "'community:bumpDownload'")).toMatch(
      /await insertCommunityPlugin\([\s\S]*invalidateCommunityLists\(\)/
    )
    expect(between("'community:delete'", "'assets:list'")).toMatch(
      /if \(!deleted \|\| deleted\.length === 0\)[\s\S]*invalidateCommunityLists\(\)/
    )
    expect(between("'assets:upload'", "'assets:download'")).toMatch(
      /await insertCommunityPlugin\([\s\S]*invalidateCommunityLists\(\)/
    )
  })

  it('включает пользователя в ключ закрытого списка студии', () => {
    expect(source).toContain('`studio:${state.user.id}:${contentCursorCacheKey(cursor)}`')
  })
})
