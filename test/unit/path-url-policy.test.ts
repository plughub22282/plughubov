import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, parse, resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { STORAGE_PUBLIC_BASE_URL } from '../../src/shared/renderer-security'
import {
  extractDeepLink,
  getForbiddenVst3Roots,
  isHttpUrl,
  isLegacyGlobalVst3Path,
  isSafeExternalPaymentUrl,
  isSubpath,
  isValidVst3Path,
  objectKeyFromPublicUrl,
  slugify
} from '../../src/main/path-url-policy'

const tempDirs: string[] = []

function makeTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'plughub-path-policy-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

describe('политика URL', () => {
  it('принимает только HTTP(S) URL и отклоняет подмену схемы и мусор', () => {
    expect(isHttpUrl('https://example.test/file.zip')).toBe(true)
    expect(isHttpUrl('http://example.test/file.zip')).toBe(true)
    expect(isHttpUrl('file:///C:/Windows/System32/calc.exe')).toBe(false)
    expect(isHttpUrl('javascript:alert(1)')).toBe(false)
    expect(isHttpUrl('не URL')).toBe(false)
  })

  it('возвращает ключ только из заданного публичного namespace', () => {
    expect(objectKeyFromPublicUrl(
      `${STORAGE_PUBLIC_BASE_URL}/community/folder%20name/file.zip`,
      'community'
    )).toBe('folder name/file.zip')
    expect(objectKeyFromPublicUrl(null, 'community')).toBeNull()
    expect(objectKeyFromPublicUrl(`${STORAGE_PUBLIC_BASE_URL}/catalog/file.zip`, 'community')).toBeNull()
    expect(objectKeyFromPublicUrl(`${STORAGE_PUBLIC_BASE_URL}/community/%2E%2E/secret`, 'community')).toBeNull()
    expect(objectKeyFromPublicUrl(`${STORAGE_PUBLIC_BASE_URL}/community/%E0%A4%A`, 'community')).toBeNull()
  })

  it('разрешает платёжные ссылки только на Telegram по HTTPS', () => {
    expect(isSafeExternalPaymentUrl('https://t.me/author')).toBe(true)
    expect(isSafeExternalPaymentUrl('https://telegram.me/author')).toBe(true)
    expect(isSafeExternalPaymentUrl('http://t.me/author')).toBe(false)
    expect(isSafeExternalPaymentUrl('https://t.me.attacker.test/author')).toBe(false)
    expect(isSafeExternalPaymentUrl('javascript:alert(1)')).toBe(false)
    expect(isSafeExternalPaymentUrl('%')).toBe(false)
    expect(isSafeExternalPaymentUrl(undefined)).toBe(false)
    expect(isSafeExternalPaymentUrl('https://user:password@t.me/author')).toBe(false)
  })
})

describe('политика путей', () => {
  it('отличает вложенный путь от родителя, соседнего каталога и самого родителя', () => {
    const parent = resolve(makeTempDir(), 'plugins')
    expect(isSubpath(parent, join(parent, 'Vendor', 'Plugin.vst3'))).toBe(true)
    expect(isSubpath(parent, resolve(parent, '..', 'plugins-evil'))).toBe(false)
    expect(isSubpath(parent, resolve(parent, '..'))).toBe(false)
    expect(isSubpath(parent, parent)).toBe(false)
  })

  it('строит список системных и автозагрузочных каталогов', () => {
    const roots = getForbiddenVst3Roots({
      SystemRoot: 'C:\\Windows',
      ProgramData: 'C:\\ProgramData',
      APPDATA: 'C:\\Users\\User\\AppData\\Roaming'
    })

    expect(roots).toContain(resolve('C:\\Windows'))
    expect(roots).toContain(resolve('C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\StartUp'))
    expect(roots).toContain(resolve('C:\\Users\\User\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\Startup'))
    expect(getForbiddenVst3Roots({})).toEqual([])
  })

  it('отклоняет корень, относительный путь, файл и пересечение с запрещённым каталогом', () => {
    const base = makeTempDir()
    const forbidden = join(base, 'Windows')
    const file = join(base, 'not-a-directory.txt')
    writeFileSync(file, 'x')
    const env = { SystemRoot: forbidden }

    expect(isValidVst3Path('relative/path', env)).toBe(false)
    expect(isValidVst3Path('', env)).toBe(false)
    expect(isValidVst3Path(undefined, env)).toBe(false)
    expect(isValidVst3Path(parse(resolve(base)).root, env)).toBe(false)
    expect(isValidVst3Path(file, env)).toBe(false)
    expect(isValidVst3Path(forbidden, env)).toBe(false)
    expect(isValidVst3Path(join(forbidden, 'System32'), env)).toBe(false)
    expect(isValidVst3Path(base, env)).toBe(false)
    expect(isValidVst3Path(join(base, 'UserVST3'), env)).toBe(true)
    expect(isValidVst3Path(join(base, 'throws'), env, {
      exists: () => true,
      isDirectory: () => { throw new Error('stat failed') }
    })).toBe(false)
  })

  it('распознаёт прежний системный VST3-путь только на соответствующей ОС', () => {
    expect(isLegacyGlobalVst3Path('C:\\Program Files\\Common Files\\VST3', 'win32')).toBe(true)
    expect(isLegacyGlobalVst3Path('/Library/Audio/Plug-Ins/VST3', 'darwin')).toBe(true)
    expect(isLegacyGlobalVst3Path('/Library/Audio/Plug-Ins/VST3', 'linux')).toBe(false)
    expect(isLegacyGlobalVst3Path(null, 'win32')).toBe(false)
  })
})

describe('нормализация внешних аргументов', () => {
  it('делает ASCII slug и использует fallback для кириллицы, пробелов и пустой строки', () => {
    expect(slugify('My Plugin 2')).toBe('my-plugin-2')
    expect(slugify(' Плагин ', 'asset')).toBe('asset')
    expect(slugify('', 'asset')).toBe('asset')
    expect(slugify('CON', 'asset')).toBe('asset')
    expect(slugify('prn', 'asset')).toBe('asset')
    expect(slugify('COM9', 'asset')).toBe('asset')
    expect(slugify('LPT1', 'asset')).toBe('asset')
    expect(slugify(undefined, 'asset')).toBe('asset')
  })

  it('извлекает только первый deep-link нужного протокола', () => {
    expect(extractDeepLink(['app.exe', '--flag', 'PlugHub://ref/ABC', 'plughub://ref/SECOND']))
      .toBe('PlugHub://ref/ABC')
    expect(extractDeepLink(['app.exe', 'https://plughub.app/r/ABC'])).toBeNull()
    expect(extractDeepLink([])).toBeNull()
  })
})
