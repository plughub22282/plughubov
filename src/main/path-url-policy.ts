import { existsSync, statSync } from 'node:fs'
import { platform } from 'node:os'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { STORAGE_PUBLIC_BASE_URL } from '../shared/renderer-security'

type PathEnvironment = Record<string, string | undefined>
type PathAccess = {
  exists: (path: string) => boolean
  isDirectory: (path: string) => boolean
}

const defaultPathAccess: PathAccess = {
  exists: existsSync,
  isDirectory: (path) => statSync(path).isDirectory()
}

export const DEEP_LINK_PROTOCOL = 'plughub'

export function isLegacyGlobalVst3Path(
  value: unknown,
  currentPlatform = platform()
): boolean {
  if (typeof value !== 'string') return false
  const normalized = resolve(value)
  if (currentPlatform === 'win32') {
    return normalized === resolve('C:\\Program Files\\Common Files\\VST3')
  }
  if (currentPlatform === 'darwin') {
    return normalized === resolve('/Library/Audio/Plug-Ins/VST3')
  }
  return false
}

export function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

/** Обратное преобразование publicUrl → ключ объекта относительно namespace (для удаления). */
export function objectKeyFromPublicUrl(
  value: string | null | undefined,
  namespacePrefix: string
): string | null {
  if (!value) return null
  const prefix = `${STORAGE_PUBLIC_BASE_URL}/${namespacePrefix}/`
  if (!value.startsWith(prefix)) return null
  try {
    const key = decodeURIComponent(value.slice(prefix.length))
    return key && !key.includes('..') ? key : null
  } catch {
    return null
  }
}

export function isSubpath(parent: string, child: string): boolean {
  const rel = relative(resolve(parent), resolve(child))
  return !!rel && !rel.startsWith('..') && !rel.includes(':')
}

/**
 * Каталоги, куда нельзя направлять vst3Path, даже если запрос пришёл от доверенного
 * фрейма. Приложение работает без повышения прав; запрет системных и автозагрузочных
 * путей остаётся defense-in-depth на случай компрометации renderer.
 */
export function getForbiddenVst3Roots(env: PathEnvironment = process.env): string[] {
  const roots: string[] = []
  if (env.SystemRoot) roots.push(env.SystemRoot)
  if (env.ProgramData) {
    roots.push(join(env.ProgramData, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'StartUp'))
  }
  if (env.APPDATA) {
    roots.push(join(env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup'))
  }
  return roots.map((root) => resolve(root))
}

// vst3Path в обычном UI всегда приходит из dialog:selectFolder, но на стороне main
// это никак не гарантировано — settings:save должен сам отвергать мусорные/опасные значения.
export function isValidVst3Path(
  value: unknown,
  env: PathEnvironment = process.env,
  pathAccess: PathAccess = defaultPathAccess
): value is string {
  if (typeof value !== 'string' || !value.trim() || !isAbsolute(value)) return false

  const resolved = resolve(value)
  if (resolve(resolved, '..') === resolved) return false

  const forbidden = getForbiddenVst3Roots(env)
  if (forbidden.some((root) =>
    resolved === root || isSubpath(root, resolved) || isSubpath(resolved, root)
  )) {
    return false
  }

  try {
    if (pathAccess.exists(resolved) && !pathAccess.isDirectory(resolved)) return false
  } catch {
    return false
  }
  return true
}

export function isSafeExternalPaymentUrl(value: string | undefined): boolean {
  if (!value) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      (url.hostname === 't.me' || url.hostname === 'telegram.me')
  } catch {
    return false
  }
}

export function slugify(value: unknown, fallback = 'plugin'): string {
  if (typeof value !== 'string') return fallback
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
  if (!slug || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(slug)) return fallback
  return slug
}

/** Первый аргумент вида `plughub://...` среди argv (Windows/Linux). */
export function extractDeepLink(
  argv: string[],
  protocol = DEEP_LINK_PROTOCOL
): string | null {
  return argv.find((argument) => argument.toLowerCase().startsWith(`${protocol}://`)) ?? null
}
