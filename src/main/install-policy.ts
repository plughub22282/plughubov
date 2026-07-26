import type { ContentCursor } from './content-pagination'

export type ContentSource = 'catalog' | 'community'
export type InstallLockOperation = 'install' | 'archive' | 'asset'

export const MAX_COMMUNITY_UPLOAD_BYTES = 1 * 1024 * 1024 * 1024

const activeInstallLocks = new Map<string, Promise<unknown>>()

export function contentCursorCacheKey(cursor: ContentCursor | null): string {
  if (!cursor) return 'first'
  return `${cursor.authorIsPremium ?? ''}:${cursor.createdAt}:${cursor.id}`
}

export function assertUploadSizeLimit(
  size: number,
  formatBytes: (bytes: number) => string
): void {
  if (size > MAX_COMMUNITY_UPLOAD_BYTES) {
    throw new Error(`Файл слишком большой для загрузки (лимит ${formatBytes(MAX_COMMUNITY_UPLOAD_BYTES)}).`)
  }
}

/**
 * Разобрать свободную цену бита («20$», «$5», «7.5») в центы. null — не распознано.
 * Диапазон $2–$15 проверяется отдельно (только для free-авторов).
 */
export function parsePriceToCents(price: string | undefined | null): number | null {
  if (!price) return null
  const match = String(price).match(/^\s*\$?\s*(\d+(?:[.,]\d{1,2})?)\s*\$?\s*$/)
  if (!match) return null
  const value = Number(match[1].replace(',', '.'))
  if (!isFinite(value) || value <= 0) return null
  const cents = Math.round(value * 100)
  return Number.isSafeInteger(cents) && cents <= 2_147_483_647 ? cents : null
}

/**
 * Исключение из антивирусной проверки определяется только доверенным источником из БД,
 * а не состоянием интерфейса renderer.
 */
export function isScanExemptSource(source: ContentSource): boolean {
  return source === 'catalog'
}

export function withInstallLock<T>(
  operation: InstallLockOperation,
  pluginId: string,
  run: () => Promise<T>
): Promise<T> {
  const lockKey = operation + ':' + pluginId
  const existing = activeInstallLocks.get(lockKey) as Promise<T> | undefined
  if (existing) return existing
  const promise = run().finally(() => { activeInstallLocks.delete(lockKey) })
  activeInstallLocks.set(lockKey, promise)
  return promise
}
