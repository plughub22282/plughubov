import { describe, expect, it, vi } from 'vitest'
import { createKeyedAsyncCache } from '../../src/main/keyed-async-cache'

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

describe('createKeyedAsyncCache', () => {
  it('кеширует одинаковый ключ до истечения TTL', async () => {
    let now = 1_000
    const loader = vi.fn()
      .mockResolvedValueOnce('first')
      .mockResolvedValueOnce('second')
    const cache = createKeyedAsyncCache(30_000, () => now)

    await expect(cache.get('assets:loop:first', loader)).resolves.toBe('first')
    now = 30_999
    await expect(cache.get('assets:loop:first', loader)).resolves.toBe('first')
    now = 31_000
    await expect(cache.get('assets:loop:first', loader)).resolves.toBe('second')
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('не смешивает страницы и пользователей с разными ключами', async () => {
    const cache = createKeyedAsyncCache(30_000)
    const loader = vi.fn(async (value: string) => value)

    await expect(cache.get('studio:user-a:first', () => loader('a'))).resolves.toBe('a')
    await expect(cache.get('studio:user-b:first', () => loader('b'))).resolves.toBe('b')
    await expect(cache.get('studio:user-a:next', () => loader('next'))).resolves.toBe('next')
    expect(loader).toHaveBeenCalledTimes(3)
  })

  it('инвалидирует только ключи выбранного префикса', async () => {
    const cache = createKeyedAsyncCache(30_000)
    const community = vi.fn()
      .mockResolvedValueOnce('community-old')
      .mockResolvedValueOnce('community-new')
    const plugins = vi.fn().mockResolvedValue('plugins')

    await cache.get('community:first', community)
    await cache.get('plugins:first', plugins)
    cache.invalidate('community:')

    await expect(cache.get('community:first', community)).resolves.toBe('community-new')
    await expect(cache.get('plugins:first', plugins)).resolves.toBe('plugins')
    expect(community).toHaveBeenCalledTimes(2)
    expect(plugins).toHaveBeenCalledOnce()
  })

  it('после инвалидации не сохраняет результат старого запроса', async () => {
    const oldRequest = deferred<string>()
    const loader = vi.fn()
      .mockImplementationOnce(() => oldRequest.promise)
      .mockResolvedValueOnce('fresh')
    const cache = createKeyedAsyncCache(30_000)

    const pending = cache.get('assets:beat:first', loader)
    cache.invalidate('assets:')
    oldRequest.resolve('stale')

    await expect(pending).resolves.toBe('fresh')
    await expect(cache.get('assets:beat:first', loader)).resolves.toBe('fresh')
    expect(loader).toHaveBeenCalledTimes(2)
  })
})
