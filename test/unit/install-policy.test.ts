import { describe, expect, it, vi } from 'vitest'
import {
  MAX_COMMUNITY_UPLOAD_BYTES,
  assertUploadSizeLimit,
  contentCursorCacheKey,
  isScanExemptSource,
  parsePriceToCents,
  withInstallLock,
  type ContentSource
} from '../../src/main/install-policy'

describe('ключ кеша страницы', () => {
  it('различает первую страницу и все поля курсора', () => {
    expect(contentCursorCacheKey(null)).toBe('first')
    expect(contentCursorCacheKey({
      createdAt: '2026-07-27T00:00:00.000Z',
      id: 'item-1'
    })).toBe(':2026-07-27T00:00:00.000Z:item-1')
    expect(contentCursorCacheKey({
      createdAt: '2026-07-27T00:00:00.000Z',
      id: 'item-1',
      authorIsPremium: false
    })).toBe('false:2026-07-27T00:00:00.000Z:item-1')
    expect(contentCursorCacheKey({
      createdAt: '2026-07-27T00:00:00.000Z',
      id: 'item-1',
      authorIsPremium: true
    })).toBe('true:2026-07-27T00:00:00.000Z:item-1')
  })
})

describe('лимит сетевой загрузки', () => {
  it('принимает границу и отклоняет первый байт сверх лимита', () => {
    const format = vi.fn(() => '1.0 GB')
    expect(() => assertUploadSizeLimit(MAX_COMMUNITY_UPLOAD_BYTES, format)).not.toThrow()
    expect(format).not.toHaveBeenCalled()
    expect(() => assertUploadSizeLimit(MAX_COMMUNITY_UPLOAD_BYTES + 1, format))
      .toThrow('Файл слишком большой для загрузки (лимит 1.0 GB).')
    expect(format).toHaveBeenCalledWith(MAX_COMMUNITY_UPLOAD_BYTES)
  })
})

describe('цена в центах', () => {
  it('разбирает поддерживаемые записи цены', () => {
    expect(parsePriceToCents('20$')).toBe(2000)
    expect(parsePriceToCents('$5')).toBe(500)
    expect(parsePriceToCents('7.5')).toBe(750)
    expect(parsePriceToCents('7,25')).toBe(725)
    expect(parsePriceToCents('0.01')).toBe(1)
    expect(parsePriceToCents('  $ 12.34  ')).toBe(1234)
  })

  it('отклоняет отрицательные, неоднозначные и очень большие значения', () => {
    expect(parsePriceToCents('-2')).toBeNull()
    expect(parsePriceToCents('цена 10')).toBeNull()
    expect(parsePriceToCents('1.234')).toBeNull()
    expect(parsePriceToCents('999999999999999999999999')).toBeNull()
    expect(parsePriceToCents('21474836.48')).toBeNull()
    expect(parsePriceToCents('9'.repeat(400))).toBeNull()
  })

  it('отклоняет пустые, нулевые и нечисловые значения', () => {
    expect(parsePriceToCents(null)).toBeNull()
    expect(parsePriceToCents(undefined)).toBeNull()
    expect(parsePriceToCents('')).toBeNull()
    expect(parsePriceToCents('0')).toBeNull()
    expect(parsePriceToCents('нет цены')).toBeNull()
  })
})

describe('исключение из антивирусной проверки', () => {
  it('разрешает исключение только доверенному catalog-источнику', () => {
    expect(isScanExemptSource('catalog')).toBe(true)
    expect(isScanExemptSource('community')).toBe(false)
    expect(isScanExemptSource('renderer' as ContentSource)).toBe(false)
  })
})

describe('блокировка операций установки', () => {
  it('дедуплицирует конкурентные вызовы с одним ключом', async () => {
    let resolveRun!: (value: string) => void
    const pending = new Promise<string>((resolve) => { resolveRun = resolve })
    const run = vi.fn(() => pending)

    const first = withInstallLock('install', 'plugin-1', run)
    const second = withInstallLock('install', 'plugin-1', run)

    expect(second).toBe(first)
    expect(run).toHaveBeenCalledTimes(1)
    resolveRun('готово')
    await expect(first).resolves.toBe('готово')
  })

  it('освобождает ключ после успеха', async () => {
    const run = vi.fn(async () => run.mock.calls.length)
    await expect(withInstallLock('archive', 'plugin-success', run)).resolves.toBe(1)
    await expect(withInstallLock('archive', 'plugin-success', run)).resolves.toBe(2)
    expect(run).toHaveBeenCalledTimes(2)
  })

  it('освобождает ключ после ошибки', async () => {
    const failed = vi.fn(async () => { throw new Error('сбой') })
    await expect(withInstallLock('asset', 'plugin-error', failed)).rejects.toThrow('сбой')

    const retry = vi.fn(async () => 'повтор')
    await expect(withInstallLock('asset', 'plugin-error', retry)).resolves.toBe('повтор')
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('не объединяет разные операции и идентификаторы', async () => {
    const install = vi.fn(async () => 'install')
    const archive = vi.fn(async () => 'archive')
    const other = vi.fn(async () => 'other')

    await expect(Promise.all([
      withInstallLock('install', 'same', install),
      withInstallLock('archive', 'same', archive),
      withInstallLock('install', 'other', other)
    ])).resolves.toEqual(['install', 'archive', 'other'])
    expect(install).toHaveBeenCalledTimes(1)
    expect(archive).toHaveBeenCalledTimes(1)
    expect(other).toHaveBeenCalledTimes(1)
  })
})
