import type { DbCommunityPlugin } from './supabase'
import { extractHashtagsFromText, stripTrailingHashtagLine } from '../shared/hashtags'

const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i

export function safeDownloadName(value: string, fallback: string): string {
  const trimmed = (value || fallback)
    .replace(/[\\/:*?"<>|]+/g, '_')
    .trim()
    .replace(/[. ]+$/, '') // Windows отбрасывает завершающие точки/пробелы при создании файла
  if (!trimmed || trimmed === '.' || trimmed === '..' || RESERVED_WINDOWS_NAMES.test(trimmed)) {
    return fallback
  }
  return trimmed
}

function extFromUrl(value: string): string {
  try {
    const pathname = new URL(value).pathname
    const ext = pathname.split('/').pop()?.split('.').pop()?.toLowerCase()
    return ext && ext.length <= 8 ? ext : 'bin'
  } catch {
    return 'bin'
  }
}

export function contentDownloadName(row: DbCommunityPlugin): string {
  const ext = extFromUrl(row.download_url)
  const base = safeDownloadName(row.name || row.id, `${row.id}`)
  return base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`
}

export function tagsFromRow(row: DbCommunityPlugin): string[] {
  if (Array.isArray(row.tags) && row.tags.length > 0) {
    return row.tags.map((tag) => tag.replace(/^#/, '')).filter(Boolean)
  }
  return extractHashtagsFromText(row.description)
}

export function descriptionFromRow(row: DbCommunityPlugin): string {
  return stripTrailingHashtagLine(row.description ?? '')
}
