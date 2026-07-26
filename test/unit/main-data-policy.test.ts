import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DbCommunityPlugin, DbPlugin } from '../../src/main/supabase'
import {
  communityPluginFromRow,
  formatBytes,
  homePreviewUrl,
  homeTabForKind,
  isMissingTagsColumnError,
  normalizeInstalled,
  normalizeSettings,
  pluginFromRow,
  withTimeout,
  type AppSettings
} from '../../src/main/main-data-policy'

const defaults: AppSettings = {
  vst3Path: 'C:\\Users\\User\\VST3',
  autoUpdate: true,
  checkUpdateOnStart: true,
  theme: 'carbon',
  language: 'ru'
}

const pluginRow: DbPlugin = {
  id: 'plugin-1',
  name: 'Plugin',
  author: 'Author',
  version: '1.0',
  description: 'Description',
  category: 'Effect',
  size: '10 MB',
  download_url: 'https://example.test/plugin.zip',
  icon_url: 'https://example.test/icon.png',
  tags: ['delay'],
  created_at: '2026-07-27T00:00:00.000Z'
}

function communityRow(overrides: Partial<DbCommunityPlugin> = {}): DbCommunityPlugin {
  return {
    id: 'community-1',
    name: 'Community',
    author: 'Author',
    version: '2.0',
    description: 'Description',
    category: 'Synth',
    size: '20 MB',
    download_url: 'https://example.test/content.zip',
    icon_url: 'https://example.test/icon.webp',
    tags: ['#bass'],
    uploader_id: 'user-1',
    downloads: 7,
    created_at: '2026-07-27T00:00:00.000Z',
    kind: 'plugin',
    price: '5$',
    payment_url: 'https://t.me/author',
    author_is_premium: true,
    preview_wet_url: 'https://example.test/wet.wav',
    preview_dry_url: 'https://example.test/dry.wav',
    ...overrides
  }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('нормализация настроек', () => {
  it.each([null, undefined, 'сломанный JSON', 42, [], true])(
    'возвращает значения по умолчанию для %j',
    (value) => {
      expect(normalizeSettings(value, defaults)).toBe(defaults)
    }
  )

  it('объединяет сохранённые значения с умолчаниями и заменяет прежний системный путь', () => {
    expect(normalizeSettings(
      {
        vst3Path: 'D:\\Audio\\VST3',
        autoUpdate: false,
        checkUpdateOnStart: false,
        theme: 'light',
        language: 'en'
      },
      defaults,
      () => false
    )).toEqual({
      vst3Path: 'D:\\Audio\\VST3',
      autoUpdate: false,
      checkUpdateOnStart: false,
      theme: 'light',
      language: 'en'
    })

    expect(normalizeSettings(
      { vst3Path: 'C:\\Program Files\\Common Files\\VST3' },
      defaults,
      () => true
    )).toEqual(defaults)
  })

  it('отбрасывает неожиданные типы, лишние поля и __proto__', () => {
    const value = JSON.parse(
      '{"theme":42,"language":"de","extra":"value","__proto__":{"polluted":true}}'
    ) as Record<string, unknown>
    const result = normalizeSettings(value, defaults, () => false) as unknown as Record<string, unknown>

    expect(result.theme).toBe(defaults.theme)
    expect(result.language).toBe(defaults.language)
    expect(result.extra).toBeUndefined()
    expect(Object.hasOwn(result, '__proto__')).toBe(false)
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined()
  })
})

describe('нормализация базы установленных плагинов', () => {
  it.each([null, undefined, 'bad', 1, [], false])('отклоняет %j', (value) => {
    expect(normalizeInstalled(value)).toEqual({})
  })

  it('оставляет только строковые даты и не копирует унаследованные поля', () => {
    const inherited = Object.create({ inherited: 'date' }) as Record<string, unknown>
    inherited.valid = '2026-07-27'
    inherited.invalid = 42

    expect(normalizeInstalled(inherited)).toEqual({ valid: '2026-07-27' })
  })

  it('отбрасывает служебные имена свойств', () => {
    const result = normalizeInstalled(JSON.parse(
      '{"plugin":"date","__proto__":"value","prototype":"value","constructor":"value"}'
    ))
    expect(result.plugin).toBe('date')
    expect(Object.hasOwn(result, '__proto__')).toBe(false)
    expect(Object.hasOwn(result, 'prototype')).toBe(false)
    expect(Object.hasOwn(result, 'constructor')).toBe(false)
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype)
  })
})

describe('отображение строк БД', () => {
  it('отображает официальный плагин и состояние установки', () => {
    expect(pluginFromRow(pluginRow, { 'plugin-1': '2026-07-27' })).toEqual({
      id: 'plugin-1',
      name: 'Plugin',
      author: 'Author',
      version: '1.0',
      description: 'Description',
      category: 'Effect',
      size: '10 MB',
      downloadUrl: 'https://example.test/plugin.zip',
      iconUrl: 'https://example.test/icon.png',
      tags: ['delay'],
      installed: true,
      installDate: '2026-07-27'
    })

    const missing = pluginFromRow({ ...pluginRow, size: undefined, tags: null }, {})
    expect(missing.size).toBe('—')
    expect(missing.tags).toBeUndefined()
    expect(missing.installed).toBe(false)
    expect(missing.installDate).toBeUndefined()
  })

  it('отображает community-контент и применяет значения по умолчанию', () => {
    const mapped = communityPluginFromRow(communityRow(), { 'community-1': 'date' }, 'Other')
    expect(mapped).toMatchObject({
      author: 'Author',
      version: '2.0',
      description: 'Description',
      category: 'Synth',
      tags: ['bass'],
      uploaderId: 'user-1',
      authorIsPremium: true,
      downloads: 7,
      installed: true,
      installDate: 'date'
    })

    const fallback = communityPluginFromRow(communityRow({
      author: null,
      version: null,
      description: 'Text\n#one #two',
      category: null,
      size: null,
      icon_url: null,
      tags: null,
      uploader_id: null,
      downloads: undefined,
      price: null,
      payment_url: null,
      preview_wet_url: null,
      preview_dry_url: null,
      author_is_premium: null
    }), {}, 'Other')
    expect(fallback).toMatchObject({
      author: '—',
      version: '',
      description: 'Text',
      category: 'Other',
      size: '—',
      tags: ['one', 'two'],
      authorIsPremium: false,
      downloads: 0,
      installed: false
    })
    expect(fallback.iconUrl).toBeUndefined()
    expect(fallback.uploaderId).toBeUndefined()
    expect(fallback.price).toBeUndefined()
    expect(fallback.paymentUrl).toBeUndefined()
    expect(fallback.previewWetUrl).toBeUndefined()
    expect(fallback.previewDryUrl).toBeUndefined()
    expect(fallback.installDate).toBeUndefined()
  })
})

describe('главная страница', () => {
  it.each([
    [null, 'marketplace'],
    [undefined, 'marketplace'],
    ['plugin', 'marketplace'],
    ['template', 'templates'],
    ['loop', 'loops'],
    ['drumkit', 'drumkits'],
    ['beat', 'beats'],
    ['preset', 'presets'],
    ['flp', 'flp'],
    ['unknown', 'flp']
  ])('сопоставляет kind %s с вкладкой %s', (kind, tab) => {
    expect(homeTabForKind(kind)).toBe(tab)
  })

  it('выбирает доступное аудиопревью', () => {
    expect(homePreviewUrl(communityRow({
      kind: 'preset',
      preview_wet_url: 'https://example.test/wet.wav'
    }))).toBe('https://example.test/wet.wav')
    expect(homePreviewUrl(communityRow({
      kind: 'preset',
      preview_wet_url: null
    }))).toBeUndefined()
    expect(homePreviewUrl(communityRow({
      kind: 'loop',
      download_url: 'https://example.test/audio.MP3?token=1'
    }))).toBe('https://example.test/audio.MP3?token=1')
    expect(homePreviewUrl(communityRow({
      kind: 'beat',
      download_url: 'https://example.test/audio.wav'
    }))).toBe('https://example.test/audio.wav')
    expect(homePreviewUrl(communityRow({
      kind: 'loop',
      download_url: 'https://example.test/archive.zip'
    }))).toBeUndefined()
    expect(homePreviewUrl(communityRow({
      kind: 'drumkit',
      download_url: 'https://example.test/audio.wav'
    }))).toBeUndefined()
  })
})

describe('форматирование и ошибки', () => {
  it.each([
    [0, '—'],
    [-1, '—'],
    [1, '1 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [10 * 1024, '10 KB'],
    [1024 * 1024, '1.0 MB'],
    [1024 * 1024 * 1024, '1.0 GB'],
    [1024 ** 4, '1024 GB']
  ])('форматирует %d байт как %s', (bytes, expected) => {
    expect(formatBytes(bytes)).toBe(expected)
  })

  it('распознаёт только ошибку отсутствующей колонки tags', () => {
    expect(isMissingTagsColumnError(new Error('column tags does not exist'))).toBe(true)
    expect(isMissingTagsColumnError('tags missing from schema cache')).toBe(true)
    expect(isMissingTagsColumnError(new Error('column price does not exist'))).toBe(false)
    expect(isMissingTagsColumnError('tags validation failed')).toBe(false)
    expect(isMissingTagsColumnError(null)).toBe(false)
  })
})

describe('ограничение времени', () => {
  it('возвращает результат и исходную ошибку до дедлайна', async () => {
    await expect(withTimeout(Promise.resolve('ok'), 100, 'таймаут')).resolves.toBe('ok')
    const error = new Error('сбой')
    await expect(withTimeout(Promise.reject(error), 100, 'таймаут')).rejects.toBe(error)
  })

  it('отклоняет зависший промис заданным сообщением', async () => {
    vi.useFakeTimers()
    const result = withTimeout(new Promise<never>(() => undefined), 50, 'время вышло')
    const assertion = expect(result).rejects.toThrow('время вышло')
    await vi.advanceTimersByTimeAsync(50)
    await assertion
  })
})
