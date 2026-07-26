export interface KeyedAsyncCache {
  get<T>(key: string, loader: () => Promise<T>): Promise<T>
  invalidate(prefix?: string): void
}

interface CacheEntry {
  generation: number
  hasValue: boolean
  value?: unknown
  expiresAt: number
  inFlight?: Promise<unknown>
}

export function createKeyedAsyncCache(
  ttlMs: number,
  now: () => number = Date.now
): KeyedAsyncCache {
  const entries = new Map<string, CacheEntry>()

  async function get<T>(key: string, loader: () => Promise<T>): Promise<T> {
    let entry = entries.get(key)
    if (!entry) {
      entry = { generation: 0, hasValue: false, expiresAt: 0 }
      entries.set(key, entry)
    }

    if (entry.hasValue && entry.expiresAt > now()) return entry.value as T
    entry.hasValue = false
    if (entry.inFlight) return entry.inFlight as Promise<T>

    const generation = entry.generation
    const pending = loader()
      .then((value) => {
        const current = entries.get(key)
        if (!current || current.generation !== generation || current.inFlight !== pending) {
          return get(key, loader)
        }
        current.value = value
        current.hasValue = true
        current.expiresAt = now() + ttlMs
        return value
      })
      .finally(() => {
        const current = entries.get(key)
        if (current?.inFlight === pending) current.inFlight = undefined
      })
    entry.inFlight = pending
    return pending
  }

  return {
    get,
    invalidate(prefix = '') {
      for (const [key, entry] of entries) {
        if (!key.startsWith(prefix)) continue
        entry.generation += 1
        entry.hasValue = false
        entry.inFlight = undefined
      }
    }
  }
}
