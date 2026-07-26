import { describe, expect, it, vi } from 'vitest'
import { createAsyncTtlCache } from '../../src/main/async-ttl-cache'

function deferred<T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
} {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

describe('createAsyncTtlCache', () => {
  it('возвращает значение из кеша только до короткого TTL', async () => {
    let now = 1_000
    const loader = vi.fn()
      .mockResolvedValueOnce('first')
      .mockResolvedValueOnce('second')
    const cache = createAsyncTtlCache(loader, { ttlMs: 3_000, now: () => now })

    await expect(cache.get()).resolves.toBe('first')
    now = 3_999
    await expect(cache.get()).resolves.toBe('first')
    now = 4_000
    await expect(cache.get()).resolves.toBe('second')
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('дедуплицирует конкурентные загрузки одним промисом', async () => {
    const first = deferred<string>()
    const loader = vi.fn(() => first.promise)
    const cache = createAsyncTtlCache(loader, { ttlMs: 3_000 })

    const left = cache.get()
    const right = cache.get()
    first.resolve('state')

    await expect(Promise.all([left, right])).resolves.toEqual(['state', 'state'])
    expect(loader).toHaveBeenCalledOnce()
  })

  it('после инвалидации не возвращает повышенные права из старой загрузки', async () => {
    const elevated = deferred<{ premium: boolean }>()
    const loader = vi.fn()
      .mockImplementationOnce(() => elevated.promise)
      .mockResolvedValueOnce({ premium: false })
    const cache = createAsyncTtlCache(loader, { ttlMs: 3_000 })

    const pending = cache.get()
    cache.invalidate()
    elevated.resolve({ premium: true })

    await expect(pending).resolves.toEqual({ premium: false })
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('не кеширует премиум после его собственного срока действия', async () => {
    let now = 1_000
    const loader = vi.fn()
      .mockResolvedValueOnce({ premium: true, premiumUntil: 2_000 })
      .mockResolvedValueOnce({ premium: false, premiumUntil: undefined })
    const cache = createAsyncTtlCache(loader, {
      ttlMs: 3_000,
      now: () => now,
      expiresAt: (state) => state.premiumUntil
    })

    await expect(cache.get()).resolves.toMatchObject({ premium: true })
    now = 1_999
    await expect(cache.get()).resolves.toMatchObject({ premium: true })
    now = 2_000
    await expect(cache.get()).resolves.toMatchObject({ premium: false })
  })

  it('запускает новую загрузку сразу после явной инвалидации', async () => {
    const loader = vi.fn()
      .mockResolvedValueOnce('cached')
      .mockResolvedValueOnce('fresh')
    const cache = createAsyncTtlCache(loader, { ttlMs: 3_000 })

    await expect(cache.get()).resolves.toBe('cached')
    cache.invalidate()
    await expect(cache.get()).resolves.toBe('fresh')
  })
})
