export interface AsyncTtlCacheOptions<T> {
  ttlMs: number
  now?: () => number
  expiresAt?: (value: T) => number | undefined
}

export interface AsyncTtlCache<T> {
  get(loaderOverride?: () => Promise<T>): Promise<T>
  invalidate(): void
}

/**
 * Короткоживущий кеш с дедупликацией конкурентной загрузки. Инвалидация меняет
 * поколение: результат уже запущенной старой загрузки не попадёт в кеш и не будет
 * возвращён её ожидающим — вместо него они дождутся новой загрузки.
 */
export function createAsyncTtlCache<T>(
  loader: () => Promise<T>,
  options: AsyncTtlCacheOptions<T>
): AsyncTtlCache<T> {
  const now = options.now ?? Date.now
  let generation = 0
  let cached: { value: T; expiresAt: number } | null = null
  let inFlight: { id: symbol; promise: Promise<T> } | null = null

  function get(loaderOverride = loader): Promise<T> {
    const currentTime = now()
    if (cached && cached.expiresAt > currentTime) return Promise.resolve(cached.value)
    cached = null
    if (inFlight) return inFlight.promise

    const loadGeneration = generation
    const flightId = Symbol('async-ttl-cache-flight')
    const pending = loaderOverride()
      .then((value) => {
        if (generation !== loadGeneration) {
          if (inFlight?.id === flightId) inFlight = null
          return get()
        }

        const valueExpiry = options.expiresAt?.(value) ?? Number.POSITIVE_INFINITY
        cached = {
          value,
          expiresAt: Math.min(now() + options.ttlMs, valueExpiry)
        }
        return value
      })
      .finally(() => {
        if (inFlight?.id === flightId) inFlight = null
      })
    inFlight = { id: flightId, promise: pending }
    return pending
  }

  return {
    get,
    invalidate() {
      generation += 1
      cached = null
      inFlight = null
    }
  }
}
