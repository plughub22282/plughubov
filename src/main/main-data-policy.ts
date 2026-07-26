import type { DbCommunityPlugin, DbPlugin } from './supabase'
import { descriptionFromRow, tagsFromRow } from './community-content'
import { isLegacyGlobalVst3Path } from './path-url-policy'

export interface AppSettings {
  vst3Path: string
  autoUpdate: boolean
  checkUpdateOnStart: boolean
  theme: string
  language: 'ru' | 'en'
}

export function normalizeSettings(
  value: unknown,
  defaults: AppSettings,
  isLegacyPath: (path: unknown) => boolean = isLegacyGlobalVst3Path
): AppSettings {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return defaults
  const saved = value as Record<string, unknown>
  const normalized: AppSettings = {
    vst3Path: typeof saved.vst3Path === 'string' ? saved.vst3Path : defaults.vst3Path,
    autoUpdate: typeof saved.autoUpdate === 'boolean' ? saved.autoUpdate : defaults.autoUpdate,
    checkUpdateOnStart: typeof saved.checkUpdateOnStart === 'boolean'
      ? saved.checkUpdateOnStart
      : defaults.checkUpdateOnStart,
    theme: typeof saved.theme === 'string' ? saved.theme : defaults.theme,
    language: saved.language === 'ru' || saved.language === 'en'
      ? saved.language
      : defaults.language
  }
  if (isLegacyPath(normalized.vst3Path)) normalized.vst3Path = defaults.vst3Path
  return normalized
}

export function normalizeInstalled(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  const forbiddenKeys = new Set(['__proto__', 'prototype', 'constructor'])
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] =>
        typeof entry[1] === 'string' && !forbiddenKeys.has(entry[0])
    )
  )
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1) return '—'
  const units = ['B', 'KB', 'MB', 'GB']
  let value = bytes
  let unitIndex = 0
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024
    unitIndex++
  }
  return `${value.toFixed(value >= 10 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`
}

export function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms)
    promise.then(
      (value) => { clearTimeout(timer); resolve(value) },
      (error) => { clearTimeout(timer); reject(error) }
    )
  })
}

export function pluginFromRow(row: DbPlugin, installed: Record<string, string>) {
  return {
    id: row.id,
    name: row.name,
    author: row.author,
    version: row.version,
    description: row.description,
    category: row.category,
    size: row.size ?? '—',
    downloadUrl: row.download_url,
    iconUrl: row.icon_url,
    tags: row.tags ?? undefined,
    installed: !!installed[row.id],
    installDate: installed[row.id]
  }
}

export function communityPluginFromRow(
  row: DbCommunityPlugin,
  installed: Record<string, string>,
  defaultCategory: string
) {
  return {
    id: row.id,
    name: row.name,
    author: row.author ?? '—',
    version: row.version ?? '',
    description: descriptionFromRow(row),
    category: row.category ?? defaultCategory,
    size: row.size ?? '—',
    downloadUrl: row.download_url,
    iconUrl: row.icon_url ?? undefined,
    tags: tagsFromRow(row),
    uploaderId: row.uploader_id ?? undefined,
    authorIsPremium: !!row.author_is_premium,
    downloads: row.downloads ?? 0,
    price: row.price ?? undefined,
    paymentUrl: row.payment_url ?? undefined,
    previewWetUrl: row.preview_wet_url ?? undefined,
    previewDryUrl: row.preview_dry_url ?? undefined,
    installed: !!installed[row.id],
    installDate: installed[row.id]
  }
}

export function homeTabForKind(kind: string | null | undefined): string {
  if (!kind || kind === 'plugin') return 'marketplace'
  if (kind === 'template') return 'templates'
  if (kind === 'loop') return 'loops'
  if (kind === 'drumkit') return 'drumkits'
  if (kind === 'beat') return 'beats'
  if (kind === 'preset') return 'presets'
  return 'flp'
}

export function homePreviewUrl(row: DbCommunityPlugin): string | undefined {
  if (row.kind === 'preset') return row.preview_wet_url ?? undefined
  if (
    (row.kind === 'loop' || row.kind === 'beat') &&
    /\.(wav|mp3|flac|ogg|m4a|aac)(?:\?|$)/i.test(row.download_url)
  ) {
    return row.download_url
  }
  return undefined
}

export function isMissingTagsColumnError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes('tags') &&
    (message.includes('column') || message.includes('schema cache'))
}
