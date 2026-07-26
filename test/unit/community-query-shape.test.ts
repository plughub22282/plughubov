import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const mainSource = readFileSync(resolve('src/main/index.ts'), 'utf8')
const schemaSource = readFileSync(resolve('supabase/schema.sql'), 'utf8')

describe('форма запросов community_plugins', () => {
  it('не проверяет null для обязательной колонки kind', () => {
    expect(mainSource).toContain(".eq('kind', 'plugin')")
    expect(mainSource).not.toContain('kind.is.null')
  })

  it('сохраняет индексы для курсорной ленты и запросов автора', () => {
    expect(schemaSource).toMatch(
      /community_plugins_feed_page_idx\s+on public\.community_plugins \(kind, created_at desc, id desc\)/
    )
    expect(schemaSource).toMatch(
      /community_plugins_uploader_kind_created_idx\s+on public\.community_plugins \(uploader_id, kind, created_at desc\)/
    )
  })
})
