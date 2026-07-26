import { describe, expect, it } from 'vitest'
import type { DbCommunityPlugin } from '../../src/main/supabase'
import {
  contentDownloadName,
  descriptionFromRow,
  safeDownloadName,
  tagsFromRow
} from '../../src/main/community-content'

function communityRow(overrides: Partial<DbCommunityPlugin> = {}): DbCommunityPlugin {
  return {
    id: 'asset-1',
    name: 'Bass Loop',
    author: 'Author',
    version: null,
    description: 'Описание',
    category: 'loop',
    download_url: 'https://storage.example/files/bass.wav',
    created_at: '2026-07-26T00:00:00.000Z',
    ...overrides
  }
}

describe('подготовка community-контента', () => {
  it('очищает недопустимые и зарезервированные имена файлов', () => {
    expect(safeDownloadName('Bass: Loop?.wav ', 'asset-1')).toBe('Bass_ Loop_.wav')
    expect(safeDownloadName('CON', 'asset-1')).toBe('asset-1')
    expect(safeDownloadName('..', 'asset-1')).toBe('asset-1')
  })

  it('добавляет расширение из URL ровно один раз', () => {
    expect(contentDownloadName(communityRow())).toBe('Bass Loop.wav')
    expect(contentDownloadName(communityRow({ name: 'Bass.WAV' }))).toBe('Bass.WAV')
    expect(contentDownloadName(communityRow({ download_url: 'не-url' }))).toBe('Bass Loop.bin')
  })

  it('берёт явные теги либо извлекает их из описания', () => {
    expect(tagsFromRow(communityRow({ tags: ['#House', 'bass'] }))).toEqual(['House', 'bass'])
    expect(tagsFromRow(communityRow({ tags: [], description: 'Трек #House и #bass' })))
      .toEqual(['house', 'bass'])
  })

  it('убирает хвостовую строку тегов из отображаемого описания', () => {
    expect(descriptionFromRow(communityRow({ description: 'Описание\n\n#house #bass' })))
      .toBe('Описание')
    expect(descriptionFromRow(communityRow({ description: null }))).toBe('')
  })
})
